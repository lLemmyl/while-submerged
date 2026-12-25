"""Löst jede Mission noch auf andere Arten als die Hilfe und sieht nach, ob sie erkannt wird.

python tests/clicks/self/variants.py TEIL VON      Ergebnis: tests/results/variants_TEIL/varianten.jsonl
Jede Art baut die Lösung um, ohne dass sie etwas anderes tut: andere Namen, while statt for, if und else vertauscht ...
"""
import ast
import copy
import json
import os
import re
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path[:0] = [ROOT, os.path.join(ROOT, "tests")]
sys.dont_write_bytecode = True
import test_game  # noqa: E402
from game import missions, trials  # noqa: E402

load, store = ast.Load(), ast.Store()


def names_of(mission):
    """Namen, die so heißen müssen: aus dem Prüfstand, der Aufgabe und anderen Dateien."""
    fixed = set(re.findall(r"\w+", " ".join(mission.bench or ()) + " " + " ".join(mission.text) + " " + " ".join(n[:-3] for n, _ in mission.files)))
    return fixed


def rename(tree, mission):
    fixed, new = names_of(mission), {}
    for node in ast.walk(tree):
        name = node.id if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store) else node.name if isinstance(node, ast.FunctionDef) and not isinstance(getattr(node, "up", None), ast.ClassDef) else node.arg if isinstance(node, ast.arg) else None
        if name and name not in fixed and not name.startswith("__") and name != "self":
            new.setdefault(name, f"mein_{name}")
    methods = {f.name for c in ast.walk(tree) if isinstance(c, ast.ClassDef) for f in c.body if isinstance(f, ast.FunctionDef)}
    words = {k.arg for c in ast.walk(tree) if isinstance(c, ast.Call) for k in c.keywords}
    new = {k: v for k, v in new.items() if k not in methods and k not in words}
    for node in ast.walk(tree):
        for part in ("id", "name", "arg"):
            if getattr(node, part, None) in new and not isinstance(node, (ast.keyword, ast.ClassDef, ast.alias)):
                setattr(node, part, new[getattr(node, part)])
        if isinstance(node, (ast.Global, ast.Nonlocal)):
            node.names = [new.get(n, n) for n in node.names]
    return tree


class CountUp(ast.NodeTransformer):
    """for i in range(n): ... -> i = 0, while i < n: ..., i = i + 1"""
    def visit_For(self, node):
        self.generic_visit(node)
        call = node.iter
        if not (isinstance(call, ast.Call) and getattr(call.func, "id", "") == "range" and len(call.args) == 1 and isinstance(node.target, ast.Name)) or node.orelse:
            return node
        if any(isinstance(n, (ast.Continue, ast.Return)) for b in node.body for n in ast.walk(b)):
            return node
        i, end = node.target.id, ast.Name(f"ende_{node.target.id}", store)
        return [ast.Assign([end], call.args[0]), ast.Assign([ast.Name(i, store)], ast.Constant(0)),
                ast.While(ast.Compare(ast.Name(i, load), [ast.Lt()], [ast.Name(end.id, load)]), [*node.body, ast.Assign([ast.Name(i, store)], ast.BinOp(ast.Name(i, load), ast.Add(), ast.Constant(1)))], [])]


class Flip(ast.NodeTransformer):
    """if a: X else: Y -> if not a: Y else: X"""
    def visit_If(self, node):
        self.generic_visit(node)
        if not node.orelse or isinstance(node.orelse[0], ast.If):
            return node
        return ast.If(ast.UnaryOp(ast.Not(), node.test), node.orelse, node.body)


class Memory(ast.NodeTransformer):
    """if frage: -> antwort = frage, if antwort:"""
    def visit_If(self, node):
        self.generic_visit(node)
        if isinstance(node.test, ast.Constant):
            return node
        return [ast.Assign([ast.Name("antwort", store)], node.test), ast.If(ast.Name("antwort", load), node.body, node.orelse)]


class Breaker(ast.NodeTransformer):
    """while frage: X -> while True: if not frage: break, X"""
    def visit_While(self, node):
        self.generic_visit(node)
        if isinstance(node.test, ast.Constant):
            return node
        return ast.While(ast.Constant(True), [ast.If(ast.UnaryOp(ast.Not(), node.test), [ast.Break()], []), *node.body], [])


class Long(ast.NodeTransformer):
    """x += 1 -> x = x + 1"""
    def visit_AugAssign(self, node):
        value = copy.deepcopy(node.target)
        value.ctx = load
        return ast.Assign([node.target], ast.BinOp(value, node.op, node.value))


class Short(ast.NodeTransformer):
    """x = x + 1 -> x += 1"""
    def visit_Assign(self, node):
        v = node.value
        if len(node.targets) == 1 and isinstance(node.targets[0], ast.Name) and isinstance(v, ast.BinOp) and isinstance(v.left, ast.Name) and v.left.id == node.targets[0].id:
            return ast.AugAssign(node.targets[0], v.op, v.right)
        return node


def whole(tree, mission):
    """Alles in einem eigenen Befehl, der am Ende aufgerufen wird."""
    if mission.bench is not None or any(isinstance(n, (ast.ClassDef, ast.Global)) for n in ast.walk(tree)):
        return tree
    heads = [n for n in tree.body if isinstance(n, (ast.FunctionDef, ast.Import, ast.ImportFrom))]
    rest = [n for n in tree.body if n not in heads]
    if any(isinstance(n, ast.FunctionDef) for n in heads) and {t.id for n in rest if isinstance(n, ast.Assign) for t in n.targets if isinstance(t, ast.Name)}:
        return tree   # die Befehle könnten Variablen von draußen lesen
    tree.body = [*heads, ast.FunctionDef("los", ast.arguments([], [], None, [], [], None, []), rest, [], None, None, []), ast.Expr(ast.Call(ast.Name("los", load), [], []))]
    return tree


def chatty(tree, mission):
    tree.body.insert(0, ast.Expr(ast.Call(ast.Name("print", load), [ast.Constant("Los geht es")], [])))
    return tree


KINDS = {"andere Namen": rename, "while statt for": lambda t, m: CountUp().visit(t), "if und else vertauscht": lambda t, m: Flip().visit(t), "Antwort erst gemerkt": lambda t, m: Memory().visit(t),
         "while True mit break": lambda t, m: Breaker().visit(t), "x = x + 1": lambda t, m: Long().visit(t), "x += 1": lambda t, m: Short().visit(t), "alles in einem Befehl": whole, "mit Begrüßung": chatty}


def judge(case, mission, code):
    """None: erkannt. Sonst (Art, Text)"""
    missing = mission.missing(missions.analyse({"main.py": code, **dict(mission.files)}))
    if missing:
        return "verlangt", missing
    if mission.trial:
        found = trials.attempt(mission, {"main.py": code, **dict(mission.files)}, "main.py")
        if found:
            return "nicht erkannt", str(found)[:300]
        if mission.bench is None:
            return None
    from game import practice
    world, answers = practice.field(mission, seed=4), {"ask_name": ["Ada"], "ask_number": ["21"], "guess": map(str, range(1, 21))}.get(mission.key, ())
    by_key = {m.key: m for m in missions.MISSIONS}
    if mission.bench is not None:
        if mission.key == "read_file":
            code = by_key["write_file"].solution + "\n" + code
        problems = case.try_out(mission, code, world, answers)
        return ("nicht erkannt", str(problems)[:300]) if problems else None
    session, _ = case.run_code(code, world, max_time=world.time + 400, timeout=60, answers=answers, until=lambda: mission.done(world, None))
    if session.error:
        return "Fehler", str(session.error)[:300]
    if mission.proof and not mission.proof(world):
        return "nicht erkannt", "proof"
    for item, _, need in mission.goals(world):
        if test_game.best(world, mission, item) < need:
            return "nicht erkannt", [item, test_game.best(world, mission, item), need]
    return None


def main(part, of):
    folder = os.path.join(ROOT, "tests", "results", f"variants_{part}")
    os.makedirs(folder, exist_ok=True)
    case, start = test_game.MissionTests(), time.time()
    done = failed = 0
    with open(os.path.join(folder, "varianten.jsonl"), "w", encoding="utf-8") as out:
        for number, mission in enumerate(missions.MISSIONS):
            if mission.upgrade or number % of != part - 1:
                continue
            plain = ast.unparse(ast.parse(mission.solution))
            for kind, change in KINDS.items():
                tree = change(ast.parse(mission.solution), mission)
                code = ast.unparse(ast.fix_missing_locations(tree))
                if code == plain:
                    continue
                try:
                    result = judge(case, mission, code)
                except BaseException as error:  # noqa: BLE001  ein Umbau, der hängt, soll die übrigen nicht aufhalten
                    result = "Absturz", repr(error)[:300]
                done += 1
                out.write(json.dumps({"nummer": number + 1, "key": mission.key, "art": kind, "ok": result is None, "was": result, "code": None if result is None else code}, ensure_ascii=False) + "\n")
                if result and result[0] != "verlangt":
                    failed += 1
                    print("FEHLER", number + 1, mission.key, kind, result, flush=True)
    print(f"{done} Umbauten, {failed} nicht erkannt, {time.time() - start:.0f} s", flush=True)


if __name__ == "__main__":
    main(*map(int, sys.argv[1:3]))
