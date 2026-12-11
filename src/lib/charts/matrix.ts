import * as d3 from "d3";

export interface PayoffRecord {
    algo0: string;
    algo1: string;
    payoff: number | null;
}

export type PayoffMode = "positional" | "seat";

export interface MatrixOptions {
    mode: PayoffMode;
}

const negative = "#B96B85";
const zero = "#e5dcd0";
const positive = "#398b80";
const cellFormat = d3.format(".3f");
const fullFormat = d3.format(".8f");
const boundFormat = d3.format(".3f");

function keyOf(algo0: string, algo1: string): string {
    return `${algo0}\0${algo1}`;
}

function discover(rows: PayoffRecord[]): string[] {
    const names: string[] = [];
    const seen = new Set<string>();
    for(const row of rows) {
        for(const name of [row.algo0, row.algo1]) {
            if(!name || seen.has(name)) continue;
            seen.add(name);
            names.push(name);
        }
    }
    return names;
}

function lookup(table: Map<string, number | null>, algo0: string, algo1: string): number | null {
    const value = table.get(keyOf(algo0, algo1));
    return value === undefined ? null : value;
}

function seatValue(table: Map<string, number | null>, row: string, column: string): number | null {
    if(row === column) return 0;
    const forward = lookup(table, row, column);
    const back = lookup(table, column, row);
    if(forward === null || back === null) return null;
    return (forward - back) / 2;
}

export function drawPayoffMatrix(
    container: HTMLElement,
    rows: PayoffRecord[],
    options: MatrixOptions
) {
    const names = discover(rows);
    const table = new Map<string, number | null>();
    for(const row of rows) {
        if(!row.algo0 || !row.algo1) continue;
        table.set(keyOf(row.algo0, row.algo1), row.payoff);
    }

    const valueAt = (row: string, column: string) => options.mode === "seat"
        ? seatValue(table, row, column)
        : lookup(table, row, column);

    const present = names.flatMap(row => names.map(column => valueAt(row, column)))
        .filter((value): value is number => value !== null && Number.isFinite(value));
    const bound = Math.max(d3.max(present, value => Math.abs(value)) ?? 0, 0);
    const scaleBound = bound === 0 ? 1 : bound;
    const color = d3.scaleLinear<string>()
        .domain([-scaleBound, 0, scaleBound])
        .range([negative, zero, positive])
        .interpolate(d3.interpolateRgb);

    const root = d3.select(container);
    root.selectAll("*").remove();

    if(!names.length) {
        root.append("p").attr("class", "matrix-empty").text("No matchups in this file.");
        return;
    }

    const cell = 58;
    const gap = 6;
    const margin = { top: 58, right: 12, bottom: 70, left: 86 };
    const inner = names.length * cell + (names.length - 1) * gap;
    const width = margin.left + inner + margin.right;
    const height = margin.top + inner + margin.bottom;

    const svg = root.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .style("display", "block")
        .style("overflow", "visible");

    svg.append("text")
        .attr("x", margin.left + inner / 2)
        .attr("y", 22)
        .attr("text-anchor", "middle")
        .attr("font-size", 15)
        .attr("fill", "var(--ink)")
        .text("Player 1");

    svg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -(margin.top + inner / 2))
        .attr("y", 18)
        .attr("text-anchor", "middle")
        .attr("font-size", 15)
        .attr("fill", "var(--ink)")
        .text("Player 0");

    names.forEach((name, index) => {
        const x = margin.left + index * (cell + gap) + cell / 2;
        const y = margin.top + index * (cell + gap) + cell / 2;
        svg.append("text")
            .attr("x", x)
            .attr("y", margin.top - 14)
            .attr("text-anchor", "middle")
            .attr("font-size", 16)
            .attr("fill", "var(--ink)")
            .text(name);
        svg.append("text")
            .attr("x", margin.left - 10)
            .attr("y", y)
            .attr("text-anchor", "end")
            .attr("dominant-baseline", "middle")
            .attr("font-size", 16)
            .attr("fill", "var(--ink)")
            .text(name);
    });

    const tip = root.append("div").attr("class", "matrix-tooltip").style("display", "none");
    const cells = names.flatMap((rowName, rowIndex) => names.map((columnName, columnIndex) => ({
        rowName,
        columnName,
        rowIndex,
        columnIndex,
        value: valueAt(rowName, columnName)
    })));

    svg.selectAll("rect.cell")
        .data(cells)
        .join("rect")
        .attr("class", "cell")
        .attr("x", d => margin.left + d.columnIndex * (cell + gap))
        .attr("y", d => margin.top + d.rowIndex * (cell + gap))
        .attr("width", cell)
        .attr("height", cell)
        .attr("rx", 8)
        .attr("fill", d => d.value === null ? "transparent" : color(d.value))
        .attr("stroke", d => d.value === null ? "var(--muted)" : "var(--ink)")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", d => d.value === null ? "4 3" : null)
        .on("pointermove", (event: PointerEvent, d) => {
            tip.style("display", null).selectAll("*").remove();
            tip.append("div").attr("class", "matrix-tip-name").text(`${d.rowName} vs ${d.columnName}`);
            tip.append("div").text(options.mode === "seat" ? "Seat-averaged payoff" : "Player 0 payoff");
            tip.append("div").text(d.value === null ? "Missing" : fullFormat(d.value));
            const node = tip.node();
            if(!node) return;
            const pad = 14;
            let left = event.clientX + pad;
            let top = event.clientY + pad;
            const bounds = node.getBoundingClientRect();
            if(left + bounds.width > window.innerWidth - 8) left = event.clientX - bounds.width - pad;
            if(top + bounds.height > window.innerHeight - 8) top = event.clientY - bounds.height - pad;
            tip.style("left", `${left}px`).style("top", `${top}px`);
        })
        .on("pointerleave", () => tip.style("display", "none"));

    svg.selectAll("text.value")
        .data(cells)
        .join("text")
        .attr("class", "value")
        .attr("x", d => margin.left + d.columnIndex * (cell + gap) + cell / 2)
        .attr("y", d => margin.top + d.rowIndex * (cell + gap) + cell / 2)
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "middle")
        .attr("font-size", 14)
        .attr("fill", d => d.value === null ? "var(--muted)" : "var(--ink)")
        .attr("pointer-events", "none")
        .text(d => d.value === null ? "—" : cellFormat(d.value));

    const legendY = margin.top + inner + 28;
    const bands = 9;
    const bandWidth = inner / bands;
    svg.selectAll("rect.band")
        .data(d3.range(bands))
        .join("rect")
        .attr("class", "band")
        .attr("x", (_, index) => margin.left + index * bandWidth)
        .attr("y", legendY)
        .attr("width", bandWidth + 0.5)
        .attr("height", 14)
        .attr("fill", (_, index) => color(-scaleBound + (2 * scaleBound * index) / (bands - 1)))
        .attr("stroke", "var(--ink)")
        .attr("stroke-width", 1.5);

    const legendLabels = [
        { x: margin.left, anchor: "start", text: boundFormat(-bound) },
        { x: margin.left + inner / 2, anchor: "middle", text: "0" },
        { x: margin.left + inner, anchor: "end", text: boundFormat(bound) }
    ];
    svg.selectAll("text.legend")
        .data(legendLabels)
        .join("text")
        .attr("class", "legend")
        .attr("x", d => d.x)
        .attr("y", legendY + 34)
        .attr("text-anchor", d => d.anchor)
        .attr("font-size", 16)
        .attr("fill", "var(--ink)")
        .text(d => d.text);
}
