// Setup und Deinstallation der Windows-App. build.py übersetzt diese Datei zweimal mit dem
// C#-Compiler, den jedes Windows mitbringt: ohne Anhang als Uninstall.exe und mit der gepackten App
// und Uninstall.exe im Bauch als Setup. Installiert wird nur für den angemeldeten Benutzer, deshalb
// sind keine Administratorrechte nötig. /S installiert oder entfernt ohne Fenster.
// Der Compiler kann nur C# 5 (kein $"", kein ?.).
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Program
{
    public const string Name = "While Submerged";
    const string AppId = "WhileSubmerged.Game";   // wie in desktop.py, sonst zeigt die Taskleiste zwei Symbole
    const string Key = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\WhileSubmerged";

    static readonly Assembly Self = Assembly.GetExecutingAssembly();
    public static readonly bool Installing = Self.GetManifestResourceInfo("app.zip") != null;
    static readonly string Version = Self.GetName().Version.ToString(3);
    static readonly string Local = Environment.GetEnvironmentVariable("LOCALAPPDATA")
        ?? Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    // Fester Ort: So löscht die Deinstallation nie einen falschen Ordner
    static readonly string Target = Path.Combine(Local, "Programs", Name);
    static readonly string Data = Path.Combine(Local, Name);   // Spielstand, siehe desktop.data_dir()
    public static readonly string Exe = Path.Combine(Target, Name + ".exe");
    static readonly string StartLink = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.Programs), Name + ".lnk");
    static readonly string DesktopLink = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Name + ".lnk");

    public static bool Update { get { return File.Exists(Exe); } }
    public static bool HasDesktopLink { get { return File.Exists(DesktopLink); } }

    public static string Tr(string german, string english)
    {
        return CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "de" ? german : english;
    }

    [STAThread]
    static int Main(string[] args)
    {
        bool silent = Array.Exists(args, a => a.Equals("/S", StringComparison.OrdinalIgnoreCase));
        // Sonst hält dieser Prozess den Ordner fest, den er löschen soll
        Environment.CurrentDirectory = Path.GetTempPath();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool first;
        using (new Mutex(true, "WhileSubmerged.Setup", out first))
        {
            if (!first) return 2;
            if (!Environment.Is64BitOperatingSystem || Environment.OSVersion.Version.Major < 10)
            {
                if (!silent) MessageBox.Show(Tr("Das Spiel braucht Windows 10 oder 11 (64 Bit).",
                    "The game needs Windows 10 or 11 (64-bit)."), Name);
                return 3;
            }
            if (!silent)
            {
                Application.Run(new Window());
                return 0;
            }
            try
            {
                WaitFor(Array.Find(args, a => a.StartsWith("/wait:")));
                if (Running()) return 1;
                if (Installing) Install(!Update || HasDesktopLink, p => { });
                else Uninstall(false);
                return 0;
            }
            catch (Exception error) { Console.Error.WriteLine(error); return 4; }
        }
    }

    /// Beim automatischen Update startet das Spiel dieses Setup und beendet sich dann.
    static void WaitFor(string argument)
    {
        if (argument == null) return;
        try { Process.GetProcessById(int.Parse(argument.Substring(6))).WaitForExit(60000); }
        catch (ArgumentException) { }   // schon beendet
        for (int i = 0; i < 40 && Running(); i++) Thread.Sleep(250);
    }

    /// Läuft das installierte Spiel (oder Code, den es gestartet hat) noch?
    public static bool Running()
    {
        foreach (Process process in Process.GetProcessesByName(Name))
        {
            try { if (process.MainModule.FileName.Equals(Exe, StringComparison.OrdinalIgnoreCase)) return true; }
            catch (Exception) { }   // gerade beendet oder von einem anderen Benutzer
        }
        return false;
    }

    /// Erst vollständig daneben auspacken, dann tauschen: Ein Abbruch lässt die alte Version heil.
    public static void Install(bool desktop, Action<int> progress)
    {
        string fresh = Target + ".new", old = Target + ".old";
        Remove(fresh);
        Remove(old);
        long size = 0;
        try
        {
            using (ZipArchive zip = new ZipArchive(Self.GetManifestResourceStream("app.zip")))
            {
                int done = 0;
                foreach (ZipArchiveEntry entry in zip.Entries)
                {
                    string path = Path.Combine(fresh, entry.FullName.Replace('/', '\\'));
                    if (entry.FullName.EndsWith("/")) Directory.CreateDirectory(path);
                    else
                    {
                        Directory.CreateDirectory(Path.GetDirectoryName(path));
                        entry.ExtractToFile(path, true);
                        size += entry.Length;
                    }
                    progress(++done * 95 / zip.Entries.Count);
                }
            }
            using (Stream from = Self.GetManifestResourceStream("uninstall.exe"))
            using (Stream to = File.Create(Path.Combine(fresh, "Uninstall.exe"))) from.CopyTo(to);
            if (Directory.Exists(Target)) Retry(() => Directory.Move(Target, old));
            try { Retry(() => Directory.Move(fresh, Target)); }
            catch
            {
                if (Directory.Exists(old) && !Directory.Exists(Target)) Directory.Move(old, Target);
                throw;
            }
        }
        catch
        {
            try { Remove(fresh); } catch (Exception) { }
            throw;
        }
        try { Remove(old); } catch (Exception) { }   // stört nicht, nächstes Mal wieder

        Link.Create(StartLink, Exe, Target, AppId);
        if (desktop) Link.Create(DesktopLink, Exe, Target, AppId);
        else File.Delete(DesktopLink);
        using (RegistryKey key = Registry.CurrentUser.CreateSubKey(Key))
        {
            string remove = "\"" + Path.Combine(Target, "Uninstall.exe") + "\"";
            key.SetValue("DisplayName", Name);
            key.SetValue("DisplayVersion", Version);
            key.SetValue("DisplayIcon", Exe);
            key.SetValue("Publisher", Name);
            key.SetValue("InstallLocation", Target);
            key.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd", CultureInfo.InvariantCulture));
            key.SetValue("UninstallString", remove);
            key.SetValue("QuietUninstallString", remove + " /S");
            key.SetValue("EstimatedSize", (int)(size / 1024), RegistryValueKind.DWord);
            key.SetValue("NoModify", 1, RegistryValueKind.DWord);
            key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        }
        Link.Refresh();
        progress(100);
    }

    public static void Uninstall(bool data)
    {
        // Ein laufendes Programm kann sich nicht löschen, aber verschieben. Den Rest macht danach cmd.
        string self = Self.Location, moved = null;
        if (self.StartsWith(Target + "\\", StringComparison.OrdinalIgnoreCase))
        {
            moved = Path.Combine(Local, "Programs", Name + " Uninstall " + Guid.NewGuid().ToString("N") + ".exe");
            File.Move(self, moved);
        }
        try { Remove(Target); }
        catch
        {
            // Wieder zurück, damit man es über die Windows-Einstellungen noch einmal versuchen kann
            if (moved != null && Directory.Exists(Target)) File.Move(moved, self);
            throw;
        }
        File.Delete(StartLink);
        File.Delete(DesktopLink);
        Registry.CurrentUser.DeleteSubKeyTree(Key, false);
        Link.Refresh();
        if (moved != null) Application.ApplicationExit += (s, e) => DeleteLater(moved);
        if (moved != null) AppDomain.CurrentDomain.ProcessExit += (s, e) => DeleteLater(moved);
        if (data) Remove(Data);
    }

    static bool deleting;
    static void DeleteLater(string path)
    {
        if (deleting) return;
        deleting = true;
        ProcessStartInfo info = new ProcessStartInfo("cmd.exe",
            "/d /c \"for /l %i in (1,1,20) do @if exist \"%WS_OLD%\" (ping -n 2 127.0.0.1 >nul & del /f \"%WS_OLD%\")\"");
        info.EnvironmentVariables["WS_OLD"] = path;
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        Process.Start(info);
    }

    static void Remove(string folder)
    {
        if (Directory.Exists(folder)) Retry(() => { if (Directory.Exists(folder)) Directory.Delete(folder, true); });
    }

    /// Virenscanner halten frisch geschriebene Dateien manchmal kurz fest.
    static void Retry(Action action)
    {
        for (int i = 0; ; i++)
        {
            try { action(); return; }
            catch (Exception error)
            {
                if (i == 20 || !(error is IOException || error is UnauthorizedAccessException)) throw;
                Thread.Sleep(250);
            }
        }
    }
}

/// Ein Fenster für beides: installieren oder entfernen.
class Window : Form
{
    static readonly Color Deep = Color.FromArgb(3, 20, 29), Pale = Color.FromArgb(159, 190, 203),
        Amber = Color.FromArgb(255, 183, 28), Ink = Color.FromArgb(230, 244, 247);

    readonly Label title = new Label(), text = new Label();
    readonly CheckBox option = new CheckBox();
    readonly Button go = new Button(), cancel = new Button();
    readonly float scale;
    readonly Bitmap picture;
    int percent = -1;
    bool busy, done;

    int S(int value) { return (int)Math.Round(value * scale); }

    public Window()
    {
        using (Graphics g = CreateGraphics()) scale = g.DpiX / 96f;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        using (Stream png = Assembly.GetExecutingAssembly().GetManifestResourceStream("icon.png"))
            picture = new Bitmap(png);
        Text = Program.Installing ? Program.Name + " Setup" : Program.Name;
        ClientSize = new Size(S(580), S(300));
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Deep;
        ForeColor = Ink;
        DoubleBuffered = true;
        AutoScaleMode = AutoScaleMode.None;
        Font = new Font("Segoe UI", 10f);

        title.Text = Program.Installing ? Program.Name : Program.Tr("Spiel entfernen?", "Remove the game?");
        title.Font = new Font("Segoe UI Semibold", 19f);
        title.SetBounds(S(212), S(38), S(350), S(44));
        text.ForeColor = Pale;
        text.SetBounds(S(214), S(86), S(346), S(76));
        option.SetBounds(S(216), S(164), S(346), S(28));
        foreach (Control label in new Control[] { title, text, option }) label.BackColor = Color.Transparent;
        Style(cancel, Color.FromArgb(14, 48, 64), Ink, 308, 116);
        Style(go, Amber, Deep, 434, 122);
        cancel.Text = Program.Tr("Abbrechen", "Cancel");
        if (Program.Installing)
        {
            bool update = Program.Update;
            text.Text = update
                ? Program.Tr("Das Spiel ist schon installiert und wird aktualisiert. Dein Spielstand und deine Skripte bleiben erhalten.",
                             "The game is already installed and will be updated. Your progress and scripts are kept.")
                : Program.Tr("Programmiere deine Tauchdrohne mit echtem Python und erobere die Tiefsee.",
                             "Program your diving drone in real Python and conquer the deep sea.");
            option.Text = Program.Tr("Symbol auf dem Desktop", "Desktop icon");
            option.Checked = !update || Program.HasDesktopLink;
            go.Text = update ? Program.Tr("Aktualisieren", "Update") : Program.Tr("Installieren", "Install");
        }
        else
        {
            text.Text = Program.Tr("Dein Spielstand und deine Skripte bleiben auf dem PC, außer du wählst das hier aus:",
                                   "Your progress and scripts stay on this PC unless you select this:");
            option.Text = Program.Tr("Auch Spielstand und Skripte löschen", "Also delete progress and scripts");
            go.Text = Program.Tr("Entfernen", "Remove");
        }
        go.Click += (s, e) => { if (done) Finish(); else Begin(); };
        cancel.Click += (s, e) => Close();
        AcceptButton = go;
        CancelButton = cancel;
        Controls.AddRange(new Control[] { title, text, option, go, cancel });
        FormClosing += (s, e) => { if (busy) e.Cancel = true; };
        Shown += (s, e) => { Activate(); go.Focus(); };
    }

    void Style(Button button, Color back, Color front, int x, int width)
    {
        button.SetBounds(S(x), S(240), S(width), S(38));
        button.FlatStyle = FlatStyle.Flat;
        button.FlatAppearance.BorderSize = 0;
        button.FlatAppearance.MouseOverBackColor = ControlPaint.Light(back, .2f);
        button.BackColor = back;
        button.ForeColor = front;
        button.Font = new Font("Segoe UI Semibold", 10f);
    }

    void Begin()
    {
        while (Program.Running())
            if (MessageBox.Show(this, Program.Tr("Das Spiel läuft noch. Bitte schließe es zuerst.",
                    "The game is still running. Please close it first."), Text,
                    MessageBoxButtons.RetryCancel, MessageBoxIcon.Information) != DialogResult.Retry) return;
        busy = true;
        go.Enabled = cancel.Enabled = option.Visible = false;
        go.BackColor = Color.FromArgb(94, 78, 36);
        text.Text = Program.Installing ? Program.Tr("Wird installiert …", "Installing …")
                                       : Program.Tr("Wird entfernt …", "Removing …");
        percent = 0;
        Invalidate();
        bool choice = option.Checked;
        Thread work = new Thread(() =>
        {
            Exception error = null;
            try
            {
                if (Program.Installing)
                    Program.Install(choice, p => BeginInvoke((Action)(() => { percent = p; Invalidate(); })));
                else Program.Uninstall(choice);
            }
            catch (Exception e) { error = e; }
            BeginInvoke((Action)(() => Ended(error)));
        });
        work.SetApartmentState(ApartmentState.STA);   // für die Verknüpfungen
        work.Start();
    }

    void Ended(Exception error)
    {
        busy = false;
        percent = -1;
        go.Enabled = true;
        go.BackColor = Amber;
        Invalidate();
        if (error != null)
        {
            title.Text = Program.Tr("Das hat nicht geklappt", "That did not work");
            text.Text = error.Message;
            go.Text = Program.Tr("Nochmal", "Try again");
            cancel.Enabled = true;
            return;
        }
        done = true;
        if (Program.Installing)
        {
            title.Text = Program.Tr("Fertig!", "Done!");
            text.Text = Program.Tr("Du findest das Spiel ab jetzt im Startmenü.", "You can now find the game in the Start menu.");
            go.Text = Program.Tr("Spielen", "Play");
            cancel.Text = Program.Tr("Schließen", "Close");
            cancel.Enabled = true;
        }
        else
        {
            title.Text = Program.Tr("Entfernt", "Removed");
            text.Text = Program.Tr("Das Spiel wurde von diesem PC entfernt.", "The game has been removed from this PC.");
            go.Text = Program.Tr("Schließen", "Close");
            cancel.Visible = false;
        }
        go.Focus();
    }

    void Finish()
    {
        if (Program.Installing)
        {
            ProcessStartInfo info = new ProcessStartInfo(Program.Exe);
            info.WorkingDirectory = Path.GetDirectoryName(Program.Exe);
            Process.Start(info);
        }
        Close();
    }

    protected override void OnPaintBackground(PaintEventArgs e)
    {
        Graphics g = e.Graphics;
        using (Brush sea = new LinearGradientBrush(ClientRectangle, Color.FromArgb(10, 74, 98), Deep, 75f))
            g.FillRectangle(sea, ClientRectangle);
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.DrawImage(picture, S(32), S(40), S(152), S(152));
        if (percent < 0) return;
        Rectangle bar = new Rectangle(S(216), S(172), S(336), S(8));
        using (Brush back = new SolidBrush(Color.FromArgb(14, 48, 64))) g.FillRectangle(back, bar);
        bar.Width = bar.Width * percent / 100;
        using (Brush front = new SolidBrush(Amber)) g.FillRectangle(front, bar);
    }
}

/// Verknüpfungen samt App-Kennung, damit die Taskleiste Fenster und angeheftetes Symbol zusammenfasst.
static class Link
{
    public static void Create(string path, string target, string folder, string appId)
    {
        IShellLinkW link = (IShellLinkW)new ShellLink();
        link.SetPath(target);
        link.SetWorkingDirectory(folder);
        link.SetIconLocation(target, 0);
        PropertyKey key = new PropertyKey();
        key.Format = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
        key.Id = 5;   // PKEY_AppUserModel_ID
        PropVariant value = new PropVariant();
        value.Type = 31;   // VT_LPWSTR
        value.Pointer = Marshal.StringToCoTaskMemUni(appId);
        try
        {
            IPropertyStore store = (IPropertyStore)link;
            store.SetValue(ref key, ref value);
            store.Commit();
        }
        finally { Marshal.FreeCoTaskMem(value.Pointer); }
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Save(path, true);
    }

    public static void Refresh() { SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero); }

    [DllImport("shell32.dll")]
    static extern void SHChangeNotify(int id, uint flags, IntPtr a, IntPtr b);

    [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
    class ShellLink { }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
    interface IShellLinkW
    {
        void GetPath(IntPtr file, int size, IntPtr data, uint flags);
        void GetIDList(out IntPtr list);
        void SetIDList(IntPtr list);
        void GetDescription(IntPtr text, int size);
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string text);
        void GetWorkingDirectory(IntPtr folder, int size);
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string folder);
        void GetArguments(IntPtr text, int size);
        void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string text);
        void GetHotkey(out short key);
        void SetHotkey(short key);
        void GetShowCmd(out int command);
        void SetShowCmd(int command);
        void GetIconLocation(IntPtr path, int size, out int index);
        void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string path, int index);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path, uint reserved);
        void Resolve(IntPtr window, uint flags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string path);
    }

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    struct PropertyKey { public Guid Format; public uint Id; }

    [StructLayout(LayoutKind.Sequential)]
    struct PropVariant { public ushort Type, A, B, C; public IntPtr Pointer, Rest; }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
    interface IPropertyStore
    {
        void GetCount(out uint count);
        void GetAt(uint index, out PropertyKey key);
        void GetValue(ref PropertyKey key, out PropVariant value);
        void SetValue(ref PropertyKey key, ref PropVariant value);
        void Commit();
    }
}
