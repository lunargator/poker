import * as d3 from "d3";

export type DataRow = Record<string, number>;

export interface Series {
    key: string;
    label: string;
    color?: string;
}

export interface StreamOptions {
    xKey: string;
    series: Series[];

    xLabel?: string;
    yLabel?: string;

    xScale?: "linear" | "log";
    normalize?: boolean;

    width?: number;
    height?: number;
}

const palette = [
    "var(--primary)",
    "var(--secondary)",
    "var(--accent)",
    "#B96B85",
    "#81965C",
    "#647DA8"
];

export function drawStreamGraph(
    container: HTMLElement,
    data: DataRow[],
    options: StreamOptions
) {
    if(!data.length || !options.series.length) return;

    const {
        xKey,
        series,
        xLabel = "",
        yLabel = "",
        xScale = "linear",
        normalize = false,
        width = 600,
        height = 320
    } = options;

    const margin = {
        top: 16,
        right: 24,
        bottom: 56,
        left: 64
    };

    const color = (i: number) => series[i].color ?? palette[i % palette.length];
    const rows = [...data].sort((a, b) => a[xKey] - b[xKey]);

    for(const row of rows) {
        if(!Number.isFinite(row[xKey])) throw new Error(`Error: key = ${xKey}`);
        if(xScale === "log" && row[xKey] <= 0) throw new Error("Error: x <= 0 (for log(x))");
        for(const { key } of series) if(!Number.isFinite(row[key]) || row[key] < 0) throw new Error(`Error: series key = ${key}`);
    }

    const root = d3.select(container);
    root.selectAll("*").remove();

    const svg = root.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .style("display", "block");

    const stack = d3.stack<DataRow>()
        .keys(series.map(s => s.key))
        .offset(
            normalize
                ? d3.stackOffsetExpand
                : d3.stackOffsetNone
        );

    const layers = stack(rows);

    const xDomain = d3.extent(
        rows, d => d[xKey]
    ) as [number, number];

    const x = (
        xScale === "log"
            ? d3.scaleLog()
            : d3.scaleLinear()
    )
        .domain(xDomain)
        .range([margin.left, width - margin.right]);

    const maxY = normalize
        ? 1
        : d3.max(layers, layer =>
            d3.max(layer, d => d[1])
        ) ?? 1;

    const y = d3.scaleLinear()
        .domain([0, maxY || 1])
        .range([height - margin.bottom, margin.top]);

    const area = d3.area<d3.SeriesPoint<DataRow>>()
        .x(d => x(d.data[xKey]))
        .y0(d => y(d[0]))
        .y1(d => y(d[1]));

    svg.selectAll("path.region")
        .data(layers)
        .join("path")
        .attr("class", "region")
        .attr("d", area)
        .attr("fill", (_, i) => color(i))
        .attr("stroke", "var(--ink)")
        .attr("stroke-width", 2.5)
        .attr("stroke-linejoin", "round")
        .attr("stroke-linecap", "round");

    const xAxis = d3.axisBottom(x)
        .ticks(6, "~s");

    const yAxis = d3.axisLeft(y)
        .ticks(4)
        .tickFormat(
            normalize
                ? d3.format(".0%")
                : d3.format("~s")
        );

    svg.append("g")
        .attr(
            "transform",
            `translate(0, ${height - margin.bottom})`
        )
        .call(xAxis);

    svg.append("g")
        .attr(
            "transform",
            `translate(${margin.left}, 0)`
        )
        .call(yAxis);

    svg.selectAll(".domain")
        .attr("stroke", "var(--ink)")
        .attr("stroke-width", 3.5)
        .attr("stroke-linecap", "round");

    svg.selectAll(".tick line")
        .attr("stroke", "var(--ink)")
        .attr("stroke-width", 2);

    svg.selectAll(".tick text")
        .attr("font-family", "var(--font-label)")
        .attr("font-size", 16)
        .attr("fill", "var(--ink)");

    svg.append("text")
        .attr("x", (margin.left + width - margin.right) / 2)
        .attr("y", height - 8)
        .attr("text-anchor", "middle")
        .attr("font-size", 18)
        .attr("fill", "var(--ink)")
        .text(xLabel);

    svg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -(margin.top + height - margin.bottom) / 2)
        .attr("y", 16)
        .attr("text-anchor", "middle")
        .attr("font-size", 18)
        .attr("fill", "var(--ink)")
        .text(yLabel);

    
    const legend = root.append("div")
        .attr("class", "stream-legend");

    const items = legend.selectAll("div")
        .data(series)
        .join("div")
        .attr("class", "stream-legend-item");

    items.append("span")
        .attr("class", "stream-legend-swatch")
        .style("background-color", (_, i) => color(i));

    items.append("span")
        .text(d => d.label);
}