"use dom";
import { Explorer } from "../../../family-tree";
import type { Family } from "../../../family-graph";
import "../../../family-tree.css";
export default function TreeCanvas({
  family,
  start,
  mode,
  ur,
  back,
  inspect,
  print,
}: {
  family: Family;
  start: string;
  mode: "light" | "dark";
  ur: boolean;
  back: () => Promise<void>;
  inspect: (id: string) => Promise<void>;
  print: (html: string) => Promise<void>;
  dom?: import("expo/dom").DOMProps;
}) {
  return (
    <>
      <style>{"body{margin:0}"}</style>
      <Explorer
        family={{ ...family, me: start || family.me }}
        account={family.me}
        mode={mode}
        ur={ur}
        back={() => void back()}
        onRecord={(id) => void inspect(id)}
        canPrint
        onPrint={(html) => void print(html)}
      />
    </>
  );
}
