"""Start der fertigen App. Mit --runner wird sie zum Python-Prozess, der den Spielercode ausführt."""
import os
import sys


def python(args):
    """Verhält sich wie python.exe, wenn Spielercode über sys.executable oder multiprocessing
    weitere Python-Prozesse startet. Sonst ginge dabei jedes Mal ein neues Spiel auf."""
    import runpy
    args = list(args)
    while args and args[0].startswith("-") and args[0] not in ("-c", "-m"):
        if args.pop(0) in ("-X", "-W"):
            args.pop(0)
    if not args:
        return
    kind = args[0]
    if kind in ("-c", "-m"):
        target, rest = args[1], args[2:]
        sys.path.insert(0, "" if kind == "-c" else os.getcwd())
    else:
        target, rest = kind, args[1:]
    sys.argv = [kind, *rest]
    if kind == "-c":
        exec(compile(target, "<string>", "exec"), sys.modules["__main__"].__dict__)
    elif kind == "-m":
        runpy.run_module(target, run_name="__main__", alter_sys=True)
    else:
        sys.path.insert(0, os.path.dirname(os.path.abspath(target)))
        runpy.run_path(target, run_name="__main__")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--runner"]:
        del sys.argv[1]
        from game.runner import main
        main()
    elif "WHILE_SUBMERGED_CHILD" in os.environ:
        del sys.frozen
        sys.dont_write_bytecode = True
        python(sys.argv[1:])
    else:
        from game.server import main
        main()
