"use client";
import {
  useMemo,
  useState,
  useEffect,
  useRef,
  type CSSProperties,
  type PointerEvent as PE,
  type ReactNode,
} from "react";
import {
  Search,
  Focus,
  Minus,
  Plus,
  Scan,
  Settings2,
  Route as RouteIcon,
  Printer,
  MoveHorizontal,
  Undo2,
  X,
  LockKeyhole,
  ArrowLeft,
  ArrowRight,
  GitFork,
  Users,
  Network,
  ChevronsLeftRight,
  UserPlus,
  Link2,
} from "lucide-react";
import {
  type Family,
  type Person,
  type Point,
  lineage,
  other,
  arrange,
  visibleNodes,
  branch,
  routes,
  curve,
  direction,
  relationship,
  cardWidth,
  cardHeight,
} from "./family-graph";
import tokens from "./design-tokens.json";

function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="tc-dialog"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="tc-head">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Face({ p }: { p: Person }) {
  return (
    <span
      className="tc-face"
      style={p.photo ? { backgroundImage: "url(" + p.photo + ")" } : undefined}
    >
      {p.restricted ? (
        <LockKeyhole />
      ) : p.photo ? null : (
        p.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((x) => x.charAt(0))
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}
function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function midpoint(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
function saved(key: string) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(v) && v.every((x) => typeof x === "string"))
      return [...new Set<string>(v)];
  } catch {}
  return [];
}
type Props = {
  family: Family;
  account: string;
  onRecord?: (id: string) => void;
  onRelative?: (
    id: string,
    mode: "add" | "manage",
    reveal: (member: string, via?: string[]) => void,
  ) => void;
  canPrint: boolean;
  onPrint?: (html: string) => void;
  ur?: boolean;
  mode?: "light" | "dark";
  back?: () => void;
};
export function Explorer({
  family,
  account,
  onRecord,
  onRelative,
  canPrint,
  onPrint,
  ur = false,
  mode,
  back,
}: Props) {
  const t = (en: string, roman: string) => (ur ? roman : en);
  const { people, links, me } = family;
  const all = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const get = (id: string) => all.get(id)!;
  const label = (p: Person) =>
    p.restricted && ur
      ? p.name
          .replace(/^Daughter of (.*)$/, "$1 ki beti")
          .replace(/^Wife of (.*)$/, "$1 ki biwi")
          .replace(/^Mother of (.*)$/, "$1 ki walida")
          .replace(/^Family member$/, "Khandan ka fard")
      : p.name;
  const display = (p: Person) =>
    label(p) +
    (people.some((q) => q.id !== p.id && label(q) === label(p))
      ? " · " + p.id.slice(0, 5)
      : "");
  const [root, setRoot] = useState(me),
    [expanded, setExpanded] = useState([me]),
    [paternal, setPaternal] = useState(false);
  const [marked, mark] = useState<string[]>([]);
  const [picking, pick] = useState<"from" | "to">(),
    [ancestors, filterAncestors] = useState(false);
  const [panel, show] = useState(""),
    [selected, select] = useState(me),
    [from, setFrom] = useState(me),
    [to, setTo] = useState(""),
    [query, search] = useState("");
  const [arranging, enable] = useState(false),
    [history, setHistory] = useState<string[][]>([]),
    [notice, message] = useState("");
  const key = "tc.layout.1." + account;
  const [order, reorder] = useState(() => saved(key));
  const graph = useMemo(() => lineage(family, paternal), [family, paternal]);
  const ids = useMemo(
    () => visibleNodes(graph, root, expanded),
    [graph, root, expanded],
  );
  const layout = useMemo(() => arrange(ids, graph, order), [ids, graph, order]);
  const { positions, edges, width, height, rows } = layout;
  const [size, resize] = useState({ w: 0, h: 0 });
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);
  const [camera, setCamera] = useState<{
    x: number;
    y: number;
    scale: number;
  } | null>(null);
  const fit = Math.min(1, size.w / width, size.h / height) || 1;
  const scale = camera?.scale ?? Math.max(fit, 0.72);
  const center = positions.get(root)!;
  const view = camera ?? {
    x: size.w / 2 - (fit < 0.72 ? center.x : width / 2) * scale,
    y: size.h / 2 - (fit < 0.72 ? center.y : height / 2) * scale,
    scale,
  };
  const pointers = useRef(new Map<number, Point>());
  const [drag, move] = useState<{
    id: string;
    dx: number;
    start: number;
  } | null>(null);
  const [panning, pan] = useState(false);
  function zoom(factor: number, a = { x: size.w / 2, y: size.h / 2 }, b = a) {
    const s = Math.min(2.5, Math.max(Math.min(0.32, fit), scale * factor));
    setCamera({
      scale: s,
      x: b.x - ((a.x - view.x) * s) / scale,
      y: b.y - ((a.y - view.y) * s) / scale,
    });
  }
  function coords(e: PE) {
    const box = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }
  function down(e: PE<HTMLDivElement>) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const id = target.closest<HTMLElement>("[data-person]")?.dataset.person;
    if (arranging && id && !target.closest(".tc-actions")) {
      move({ id, dx: 0, start: e.clientX });
    } else if (target.closest("button")) return;
    else {
      pan(true);
      pointers.current.set(e.pointerId, coords(e));
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pointerMove(e: PE) {
    if (drag) {
      move({ ...drag, dx: (e.clientX - drag.start) / scale });
      return;
    }
    const map = pointers.current,
      prev = map.get(e.pointerId);
    if (!prev) return;
    const next = coords(e),
      second = [...map].find(([i]) => i !== e.pointerId)?.[1];
    map.set(e.pointerId, next);
    if (!second) zoom(1, prev, next);
    else
      zoom(
        distance(next, second) / Math.max(1, distance(prev, second)),
        midpoint(prev, second),
        midpoint(next, second),
      );
  }
  function shift(id: string, steps: number) {
    const row = rows.find((r) => r.includes(id))!;
    const i = row.indexOf(id),
      j = Math.max(0, Math.min(row.length - 1, i + steps));
    if (i === j) return;
    const changed = [...row];
    changed.splice(i, 1);
    changed.splice(j, 0, id);
    setHistory((h) => [...h, order]);
    reorder([...order.filter((v) => !row.includes(v)), ...changed]);
  }
  function release(e: PE) {
    if (drag && e.type === "pointerup")
      shift(drag.id, Math.round(drag.dx / 234));
    move(null);
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) pan(false);
  }
  function close() {
    pick(undefined);
    show("");
    search("");
  }
  function centerAt(id: string, via: string[] = []) {
    mark([]);
    setRoot(id);
    setExpanded([id, ...via]);
    setCamera(null);
    close();
  }
  function toggle(id: string) {
    mark([]);
    const updated = expanded.includes(id)
      ? expanded.filter((k) => k !== id)
      : [...expanded, id];
    const keep = visibleNodes(graph, root, updated);
    setExpanded(updated.filter((k) => keep.has(k)));
    if (camera) {
      const before = positions.get(id)!,
        after = arrange(keep, graph, order).positions.get(id)!;
      setCamera({
        ...camera,
        x: camera.x + (before.x - after.x) * scale,
        y: camera.y + (before.y - after.y) * scale,
      });
    }
    close();
  }
  function quick(id: string) {
    select(id);
    show("quick");
  }
  function find(id: string, compare = false) {
    setFrom(id);
    setTo("");
    show(compare ? "branches" : "path");
  }
  function save(value: string[]) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      message(
        t("Layout saved on this device", "Tarteeb is device par mehfooz hai"),
      );
    } catch {
      message(
        t(
          "Storage unavailable. Layout kept for this session only.",
          "Tarteeb sirf is session ke liye hai.",
        ),
      );
    }
    reorder(value);
    setHistory([]);
    enable(false);
    close();
  }
  const path = useMemo(
    () => (to ? routes(family, from, to) : []),
    [family, from, to],
  );
  const active = get(selected);
  const matches = people.filter((p) =>
    display(p).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const choices =
    picking && ancestors
      ? matches.filter(
          (p) =>
            p.founder ||
            links.some((e) => e.kind !== "Marriage" && e.source === p.id),
        )
      : matches;
  const sorted = [...people].sort(
    (a, b) =>
      Number(b.founder) - Number(a.founder) || label(a).localeCompare(label(b)),
  );
  const options = sorted.map((p) => (
    <option key={p.id} value={p.id}>
      {display(p)}
      {p.founder ? t(" · Founder", " · Baani") : ""}
    </option>
  ));
  const familyTitle = t("Full family", "Poora khandan"),
    paternalTitle = t("Paternal lineage", "Walid ka shajra");
  const adjust = t("Arrange layout", "Tarteeb badlein"),
    finder = t("Find relationship", "Rishta maloom karein"),
    lookup = t("Find a member", "Fard talash karein"),
    settings = t("Tree options", "Shajray ke options"),
    compare = t("Family branches", "Khandani shaakhein");
  const onScreen = (id: string) => {
    const p = positions.get(id)!;
    return { ...p, x: p.x + (drag?.id === id ? drag.dx : 0) };
  };
  function lines(print = false) {
    return edges.map((e, i) => {
      const a = print ? positions.get(e.source)! : onScreen(e.source),
        b = print ? positions.get(e.target)! : onScreen(e.target);
      const marriage = e.kind === "Marriage";
      const highlighted =
        !print &&
        marked.includes(e.source) &&
        marked.includes(e.target) &&
        Math.abs(marked.indexOf(e.source) - marked.indexOf(e.target)) === 1;
      return (
        <path
          key={[e.source, e.target, e.kind, i].join("-")}
          d={curve(e, a, b)}
          fill="none"
          stroke={highlighted || marriage ? "var(--coral)" : "currentColor"}
          opacity={highlighted || marriage ? 1 : 0.58}
          strokeWidth={highlighted ? 4 : 2}
          strokeDasharray={
            marriage
              ? e.state === "Married"
                ? undefined
                : "5 5"
              : e.kind === "Step"
                ? "2 5"
                : e.kind === "Adoptive"
                  ? "9 5"
                  : undefined
          }
        >
          <title>{marriage ? e.state : e.kind}</title>
        </path>
      );
    });
  }
  const branches =
    panel === "branches" && to ? [branch(graph, from), branch(graph, to)] : [];
  const style = {
    "--tree-motion": tokens.motion.tree + "ms",
    "--tc-radius": tokens.radius.md + "px",
    "--tc-large": tokens.radius.lg + "px",
    "--tc-sm": tokens.space.sm + "px",
    "--tc-md": tokens.space.md + "px",
    "--tc-lg": tokens.space.lg + "px",
    "--tc-body": tokens.type.body + "px",
    "--tc-small": tokens.type.caption + "px",
    ...(mode &&
      Object.fromEntries(
        Object.entries(tokens.colors[mode]).map(([k, v]) => [
          "--" + k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()),
          v,
        ]),
      )),
  } as CSSProperties;
  const years = (p: Person) =>
    [
      p.born.slice(0, 4),
      p.deceased ? p.died.slice(0, 4) || t("Deceased", "Marhoom") : null,
    ]
      .filter(Boolean)
      .join(" – ");
  return (
    <div className={"tc-tree" + (back ? " tc-member" : "")} style={style}>
      {back && (
        <header className="tc-head">
          <button aria-label={t("Back", "Wapas")} onClick={back}>
            <ArrowLeft />
          </button>
          <h2>Shajra-e-Nasab</h2>
          <button aria-label={settings} onClick={() => show("options")}>
            <Settings2 />
          </button>
        </header>
      )}
      <div className="tc-toolbar">
        <div className="tc-modes">
          {[familyTitle, paternalTitle].map((name, i) => (
            <button
              key={i}
              aria-pressed={Number(paternal) === i}
              onClick={() => {
                setPaternal(!!i);
                centerAt(root);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="tc-actions">
          <button
            title={lookup}
            aria-label={lookup}
            onClick={() => {
              search("");
              show("lookup");
            }}
          >
            <Search />
          </button>
          <select
            aria-label="Center tree"
            value={root}
            onChange={(e) => centerAt(e.target.value)}
          >
            {options}
          </select>
        </div>
        <button className="tc-primary" onClick={() => find(root)}>
          <RouteIcon />
          {finder}
        </button>
        {!back && (
          <button
            title={settings}
            aria-label={settings}
            onClick={() => show("options")}
          >
            <Settings2 />
          </button>
        )}
      </div>
      {arranging && (
        <div className="tc-edit">
          <span>
            {t(
              "Drag cards left or right. Family links stay the same.",
              "Card dayein ya bayein kheenchain. Rishtay nahi badlein ge.",
            )}
          </span>
          <button
            disabled={!history.length}
            onClick={() => {
              reorder(history.at(-1)!);
              setHistory(history.slice(0, -1));
            }}
          >
            <Undo2 />
            {t("Undo", "Wapas")}
          </button>
          <button onClick={() => show("reset")}>
            {t("Reset layout", "Tarteeb bahal karein")}
          </button>
          <button
            onClick={() => {
              reorder(history[0] ?? order);
              setHistory([]);
              enable(false);
            }}
          >
            {t("Cancel", "Mansookh")}
          </button>
          <button className="tc-primary" onClick={() => save(order)}>
            {t("Save arrangement", "Mehfooz karein")}
          </button>
        </div>
      )}
      <div className="tc-area">
        <div
          ref={canvas}
          className={"tc-canvas" + (panning || drag ? " tc-moving" : "")}
          onPointerDown={down}
          onPointerMove={pointerMove}
          onPointerCancel={release}
          onPointerUp={release}
        >
          <div
            className="tc-world"
            style={{
              width,
              height,
              transform:
                "translate(" +
                view.x +
                "px," +
                view.y +
                "px) scale(" +
                scale +
                ")",
            }}
          >
            <svg width={width} height={height} style={{ overflow: "visible" }}>
              {lines()}
            </svg>
            {[...ids].map((id) => {
              const p = get(id),
                point = onScreen(id),
                canExpand = graph.some(
                  (e) =>
                    other(e, id) &&
                    (!ids.has(other(e, id)) || expanded.includes(id)),
                );
              const open = expanded.includes(id);
              const row = rows.find((r) => r.includes(id))!;
              return (
                <div
                  data-person={id}
                  key={id}
                  data-active={id === root || marked.includes(id)}
                  className={"tc-card" + (arranging ? " tc-drag" : "")}
                  style={{
                    width: cardWidth,
                    height: cardHeight,
                    transform:
                      "translate(" +
                      (point.x - cardWidth / 2) +
                      "px," +
                      (point.y - cardHeight / 2) +
                      "px)",
                    zIndex: drag?.id === id ? 3 : 1,
                  }}
                >
                  <button
                    className="tc-person"
                    title={display(p)}
                    onClick={() => quick(id)}
                  >
                    <Face p={p} />
                    <span>
                      <strong>{display(p)}</strong>
                      <small>
                        {years(p) || (p.founder ? t("Founder", "Baani") : "")}
                      </small>
                    </span>
                  </button>
                  <div className="tc-actions">
                    {arranging ? (
                      <>
                        <button
                          aria-label={"Left " + label(p)}
                          disabled={row[0] === id}
                          onClick={() => shift(id, -1)}
                        >
                          <ArrowLeft />
                        </button>
                        <MoveHorizontal />
                        <button
                          aria-label={"Right " + label(p)}
                          disabled={row.at(-1) === id}
                          onClick={() => shift(id, 1)}
                        >
                          <ArrowRight />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          title={t("Center in tree", "Markaz banayein")}
                          aria-label={"Center " + label(p)}
                          onClick={() => centerAt(id)}
                        >
                          <Focus />
                        </button>
                        {canExpand && (
                          <button
                            className="tc-expand"
                            aria-expanded={open}
                            aria-label={
                              (open ? "Collapse " : "Expand ") + label(p)
                            }
                            onClick={() => toggle(id)}
                          >
                            {open ? <Minus /> : <Plus />}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="tc-zoom">
          <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
            <Minus />
          </button>
          <span>{Math.round(scale * 100)}%</span>
          <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
            <Plus />
          </button>
          <button
            title={t("Fit all", "Sab dikhayein")}
            aria-label="Fit all"
            onClick={() =>
              setCamera({
                x: (size.w - width * fit) / 2,
                y: (size.h - height * fit) / 2,
                scale: fit,
              })
            }
          >
            <Scan />
          </button>
        </div>
      </div>
      <div className="tc-foot">
        <span>
          <Users />
          {ids.size} / {people.length}
        </span>
        <button onClick={() => find(root, true)}>
          <GitFork />
          {compare}
        </button>
        {!arranging && (
          <button
            onClick={() => {
              message("");
              enable(true);
            }}
          >
            <MoveHorizontal />
            {adjust}
          </button>
        )}
        {canPrint && (
          <button onClick={() => show("print")}>
            <Printer />
            {t("Export tree", "Shajra nikaalein")}
          </button>
        )}
      </div>
      {notice && (
        <button role="status" onClick={() => message("")}>
          {notice}
          <X />
        </button>
      )}
      {panel === "options" && (
        <Dialog title={settings} close={close}>
          <button
            onClick={() => {
              setPaternal(!paternal);
              centerAt(root);
            }}
          >
            <Network />
            {paternal ? familyTitle : paternalTitle}
          </button>
          <button
            onClick={() => {
              enable(true);
              close();
            }}
          >
            <MoveHorizontal />
            {adjust}
          </button>
          <button
            onClick={() => {
              setCamera({
                x: (size.w - width * fit) / 2,
                y: (size.h - height * fit) / 2,
                scale: fit,
              });
              close();
            }}
          >
            <Scan />
            {t("Fit all", "Sab dikhayein")}
          </button>
          <button onClick={() => centerAt(me)}>
            <Focus />
            {t("Return to starting member", "Pehle fard par wapas")}
          </button>
          {canPrint && (
            <button onClick={() => show("print")}>
              <Printer />
              {t("Export tree", "Shajra nikaalein")}
            </button>
          )}
          <p>
            {t(
              "Solid lines connect biological parents. Long dashes show adoption and dots show stepfamilies. Coral marks marriage, dashed for past marriages.",
              "Seedhi lakeer asal walidain, lambi tooti lakeer goad liye bachay aur nuqtay sautelon ke liye hain. Surkh lakeer shadi aur tooti surkh lakeer sabiq shadi hai.",
            )}
          </p>
        </Dialog>
      )}
      {panel === "reset" && (
        <Dialog
          title={t("Reset arrangement?", "Tarteeb bahal karein?")}
          close={close}
        >
          <p>
            {t(
              "Restore automatic positions on this device.",
              "Is device par pehli tarteeb bahal karein.",
            )}
          </p>
          <button onClick={() => save([])}>{t("Reset", "Bahal karein")}</button>
        </Dialog>
      )}
      {panel === "lookup" && (
        <Dialog title={lookup} close={close}>
          <input
            type="search"
            aria-label={lookup}
            placeholder={t("Search by name", "Naam se dhoondein")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="tc-list">
            {matches.length === 0 ? (
              <p>{t("No relatives found", "Koi rishtedaar nahi mila")}</p>
            ) : (
              matches.map((p) => (
                <button key={p.id} onClick={() => centerAt(p.id)}>
                  <Face p={p} />
                  {display(p)} {years(p)}
                </button>
              ))
            )}
          </div>
        </Dialog>
      )}
      {panel === "quick" && (
        <Dialog title={display(active)} close={close}>
          <div className="tc-summary">
            <Face p={active} />
            <div>
              {active.restricted
                ? t(
                    "Name and photograph are private.",
                    "Naam aur tasveer makhfi hain.",
                  )
                : years(active) || t("Dates unknown", "Tareekh maloom nahi")}
            </div>
          </div>
          {!active.restricted && active.bio && <p>{active.bio}</p>}
          {active.restricted && links.some((e) => other(e, selected)) && (
            <button
              onClick={() => {
                setPaternal(false);
                centerAt(selected);
              }}
            >
              <Network />
              {t("View family connections", "Khandani rishtay dekhein")}
            </button>
          )}
          {onRelative && (
            <>
              <button
                className="tc-primary"
                onClick={() => {
                  close();
                  onRelative(selected, "add", centerAt);
                }}
              >
                <UserPlus />
                Add relative
              </button>
              <button
                onClick={() => {
                  close();
                  onRelative(selected, "manage", centerAt);
                }}
              >
                <Link2 />
                Manage connections
              </button>
            </>
          )}
          <button
            className={onRelative ? undefined : "tc-primary"}
            onClick={() => centerAt(selected)}
          >
            <Focus />
            {t("Center in tree", "Markaz banayein")}
          </button>
          {ids.has(selected) && graph.some((e) => other(e, selected)) && (
            <button onClick={() => toggle(selected)}>
              {expanded.includes(selected)
                ? t("Collapse", "Sametein")
                : t("Expand immediate family", "Qareebi rishtedaar dikhayein")}
            </button>
          )}
          <button onClick={() => find(selected)}>
            <RouteIcon />
            {finder}
          </button>
          {onRecord && (
            <button onClick={() => onRecord(selected)}>
              {back ? t("View profile", "Profile dekhein") : "View record"}
            </button>
          )}
          <strong>{t("Family connections", "Khandani rishtay")}</strong>
          <div className="tc-list">
            {links
              .filter((e) => other(e, selected))
              .map((e, i) => {
                const p = get(other(e, selected));
                return (
                  <button key={i} onClick={() => quick(p.id)}>
                    {direction(e, p, ur)} · {display(p)}{" "}
                    {[e.start, e.end].filter(Boolean).join(" – ")}
                  </button>
                );
              })}
          </div>
        </Dialog>
      )}
      {picking && (
        <Dialog
          title={t("Choose a member", "Fard chunein")}
          close={() => {
            pick(undefined);
            search("");
          }}
        >
          <input
            type="search"
            aria-label={lookup}
            placeholder={t("Search by name", "Naam se dhoondein")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button
            aria-pressed={ancestors}
            onClick={() => filterAncestors(!ancestors)}
          >
            {ancestors
              ? t("Show all members", "Tamam afraad dikhayein")
              : t("Start from an ancestor", "Buzurg se shuru karein")}
          </button>
          <div className="tc-list">
            {choices.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  if (picking === "from") setFrom(p.id);
                  else setTo(p.id);
                  pick(undefined);
                  search("");
                }}
              >
                <Face p={p} />
                {display(p)} {years(p)}
              </button>
            ))}
            {!choices.length && (
              <p>{t("No relatives found", "Koi rishtedaar nahi mila")}</p>
            )}
          </div>
        </Dialog>
      )}
      {!picking && (panel === "path" || panel === "branches") && (
        <Dialog title={panel === "path" ? finder : compare} close={close}>
          {(["from", "to"] as const).map((k) => {
            const text =
                k === "from"
                  ? t("First member", "Pehla fard")
                  : t("Second member", "Doosra fard"),
              id = k === "from" ? from : to;
            return (
              <div key={k} className="tc-list">
                <strong>{text}</strong>
                <button
                  aria-label={text}
                  onClick={() => {
                    filterAncestors(false);
                    search("");
                    pick(k);
                  }}
                >
                  <Search />
                  {id ? display(get(id)) : t("Choose a member", "Fard chunein")}
                </button>
              </div>
            );
          })}
          {to && (
            <button
              onClick={() => {
                setFrom(to);
                setTo(from);
              }}
            >
              <ChevronsLeftRight />
              {t("Swap members", "Jagah badlein")}
            </button>
          )}
          {panel === "branches" && (
            <>
              <p>
                {paternal ? paternalTitle : familyTitle} ·{" "}
                {t(
                  "Counts include the selected ancestor.",
                  "Ginti mein chuna hua fard bhi shamil hai.",
                )}
              </p>
              {branches.map((set, i) => (
                <button key={i} onClick={() => centerAt(i ? to : from)}>
                  {display(get(i ? to : from))} · {set.size}
                </button>
              ))}
              {!!branches.length && (
                <>
                  <strong>{t("Shared members", "Mushtarka afraad")}</strong>
                  <div className="tc-list">
                    {[...branches[0]]
                      .filter((id) => branches[1].has(id))
                      .map((id) => (
                        <button key={id} onClick={() => centerAt(id)}>
                          {display(get(id))}
                        </button>
                      ))}
                    {![...branches[0]].some((id) => branches[1].has(id)) &&
                      t("None", "Koi nahi")}
                  </div>
                </>
              )}
              <strong>
                {t("Start from an ancestor", "Buzurg se shuru karein")}
              </strong>
              <div className="tc-list">
                {sorted
                  .filter(
                    (p) =>
                      p.founder ||
                      graph.some(
                        (e) => e.source === p.id && e.kind !== "Marriage",
                      ),
                  )
                  .map((p) => (
                    <button key={p.id} onClick={() => centerAt(p.id)}>
                      {display(p)} · {branch(graph, p.id).size}
                    </button>
                  ))}
              </div>
            </>
          )}
          {panel === "path" && to && (
            <>
              {!path.length && (
                <p>
                  {t(
                    "No recorded connection between these members.",
                    "In afraad mein koi rishta darj nahi.",
                  )}
                </p>
              )}
              {path.map((r, i) => (
                <section className="tc-path" key={i}>
                  <small>
                    {i
                      ? t("Another connection", "Doosra rishta")
                      : t("Primary connection", "Bunyadi rishta")}
                  </small>
                  <h3>{relationship(r, get(to), ur)}</h3>
                  {r.nodes.map((id, j) => (
                    <div key={id}>
                      {j > 0 && (
                        <small>
                          ↓ {direction(r.steps[j - 1], get(id), ur)}
                        </small>
                      )}
                      <button onClick={() => quick(id)}>
                        <Face p={get(id)} />
                        {display(get(id))}
                      </button>
                    </div>
                  ))}
                  <button
                    className="tc-primary"
                    onClick={() => {
                      mark(r.nodes);
                      setPaternal(false);
                      setRoot(from);
                      setExpanded(r.nodes.slice(0, -1));
                      const scene = arrange(
                        visibleNodes(links, from, r.nodes.slice(0, -1)),
                        links,
                        order,
                      );
                      const s = Math.min(
                        1,
                        size.w / scene.width,
                        size.h / scene.height,
                      );
                      setCamera({
                        scale: s,
                        x: (size.w - scene.width * s) / 2,
                        y: (size.h - scene.height * s) / 2,
                      });
                      close();
                    }}
                  >
                    {t("Show in tree", "Shajray mein dekhein")}
                  </button>
                </section>
              ))}
            </>
          )}
        </Dialog>
      )}
      {panel === "print" && canPrint && (
        <Dialog title={t("Print preview", "Print se pehle")} close={close}>
          <p>
            {t(
              "Only the open branches are included. Restricted identities are hidden. Select Save as PDF in the print menu to download.",
              "Sirf khuli shaakhein shamil hain. Makhfi naam chhupe hain. Print menu mein Save as PDF chunein.",
            )}
          </p>
          <div className="tc-sheet">
            <h3>Shajra-e-Nasab · {paternal ? paternalTitle : familyTitle}</h3>
            <svg viewBox={"0 0 " + width + " " + height} width="100%">
              {lines(true)}
              {[...positions].map(([id, { x, y }]) => {
                const p = get(id),
                  hide = p.restricted || p.privatePrint,
                  name = hide ? t("Private member", "Makhfi fard") : p.name;
                return (
                  <g key={id}>
                    <rect
                      x={x - 98}
                      y={y - 57}
                      width="196"
                      height="114"
                      rx={tokens.radius.md}
                      stroke="currentColor"
                      fill="var(--surface)"
                    />
                    <text
                      x={x}
                      y={y}
                      fill="currentColor"
                      textAnchor="middle"
                      fontSize={tokens.type.caption}
                    >
                      {name.slice(0, 23)}
                    </text>
                    <text
                      x={x}
                      y={y + 22}
                      fill="currentColor"
                      textAnchor="middle"
                      fontSize={tokens.type.caption}
                    >
                      {name.length > 23
                        ? name.slice(23, 44) + (name.length > 44 ? "…" : "")
                        : hide
                          ? ""
                          : years(p)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <button
            className="tc-primary"
            onClick={(event) => {
              if (!onPrint) return window.print();
              const sheet =
                event.currentTarget.parentElement?.querySelector(".tc-sheet");
              if (sheet) {
                const c = tokens.colors.light;
                onPrint(
                  `<html><head><meta charset="utf-8"><style>body{font-family:sans-serif;color:${c.ink};--surface:${c.surface};--coral:${c.coral}}svg{max-height:80vh}</style></head><body>${sheet.outerHTML}</body></html>`,
                );
              }
            }}
          >
            <Printer />
            {t("Print or save PDF", "Print ya PDF save karein")}
          </button>
        </Dialog>
      )}
    </div>
  );
}
