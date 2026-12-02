/*
 * Bubble grid: seats on x, one row per voter model, bubble area showing how
 * often that seat count occurred.
 *
 * The browser counterpart of _render_method_bubbles_figure. Two details carried
 * over deliberately:
 *
 *  - Area, not radius, encodes the count. Radius would exaggerate large values
 *    by squaring them.
 *  - The pooled "Combined" row is an average across voter models, not a sum, so
 *    it sits on the same scale as the rows above it. It is labelled as pooled in
 *    the tooltip rather than being passed off as another model.
 *
 * Bubbles are keyed by (model, seat count): changing the voting system swells or
 * shrinks each one to its new count in place, and switching a model off slides
 * the remaining rows up as that row's bubbles collapse.
 */

import {
  PANEL, FOCAL_MARGIN, seatScale, seatTicks, drawSeatAxis, drawReferenceLine, drawPanelTitle,
  makeTooltip, emptyState, clearEmptyState, drawLegend,
  ensure, ensureSvg, motion, meanSeats, drawMeanLines,
} from './axes.js';

const MAX_AREA = 260;
const MIN_AREA = 12;
// Clear space left between two touching bubbles, in px. Without it the largest
// pair in adjacent columns meet exactly and read as one shape.
const BUBBLE_GAP = 1.5;

export function renderBubble(container, bundle, manifest, view) {
  const { runMeta, slateSeats } = bundle;
  const system = view.systems[0];
  const slate = view.slate;
  const models = view.models;                      // pooled row included, last
  const modelIds = new Set(models.map((m) => m.id));
  // The by-slate table, as in the histogram beside it: the focal group is one of
  // the slates and its rows reproduce the focal table exactly.
  const records = slateSeats.filter(
    (r) => r.system === system.id && r.slate === slate.id && modelIds.has(r.mode) && r.plans > 0,
  );

  if (!records.length) {
    emptyState(container, 'No seat data for this selection.');
    return;
  }
  clearEmptyState(container);

  const palette = manifest.palette;
  const tooltip = makeTooltip();

  const width = PANEL.width;
  // The histogram's panel height, not one derived from the row count: these two
  // figures sit side by side, and a bubble panel that grew and shrank as models
  // were toggled would never line up with the histogram beside it.
  const height = PANEL.height;
  const margin = FOCAL_MARGIN;   // shared, so a seat sits at the same x in both
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  /*
   * Area is scaled from this system's per-model counts, whether or not those
   * models are currently on show.
   *
   * Only the per-model counts, because the pooled row averages them and would
   * otherwise shrink every individual bubble. But not only the *selected*
   * records: with the pooled row selected on its own there are no per-model
   * records left to measure, which left the domain at [0, 1] and clamped every
   * bubble to the maximum -- four different plan counts drawn the same size.
   * Reading the basis off the run rather than the selection also means toggling
   * a model no longer resizes the bubbles that stayed.
   */
  const scaleBasis = slateSeats.filter(
    (r) => r.system === system.id && r.slate === slate.id && !r.pooled,
  );
  const perModelMax = d3.max(scaleBasis, (r) => r.plans) || 1;

  // Shared with the histogram beside it, so the two always line up.
  const seatMax = view.seatMax;
  const x = seatScale(seatMax, innerWidth);
  const y = d3.scalePoint().domain(models.map((m) => m.id)).range([0, innerHeight]).padding(0.6);

  /*
   * The largest bubble is capped to the space a cell actually has.
   *
   * MAX_AREA alone is a fixed size on a panel whose columns get narrower as the
   * seat axis gets longer: at 7 seats a column is ~25px and a 9px-radius bubble
   * clears its neighbour, but at 15 seats the column is ~13px and the same
   * bubble overlaps the one beside it, so two counts read as one blob. The cap
   * is half the tighter of the column and row spacing, less a hairline gap.
   *
   * Both ends of the range are scaled by the same factor rather than clamping
   * the top alone: shrinking the maximum toward an unchanged minimum would
   * flatten the difference between a rare outcome and a common one, which is
   * the thing the area encodes. Scaling both keeps every ratio intact and
   * simply draws the whole family smaller.
   */
  const columnStep = x(1) - x(0);
  const rowStep = models.length > 1
    ? Math.abs(y(models[1].id) - y(models[0].id))
    : innerHeight;
  const fitRadius = Math.max(2, Math.min(columnStep, rowStep) / 2 - BUBBLE_GAP);
  const maxArea = Math.min(MAX_AREA, Math.PI * fitRadius * fitRadius);
  const minArea = MIN_AREA * (maxArea / MAX_AREA);

  const area = d3.scaleLinear().domain([0, perModelMax]).range([minArea, maxArea]).clamp(true);
  const radius = (plans) => Math.sqrt(area(plans) / Math.PI);
  const seats = seatTicks(seatMax);

  const svg = ensureSvg(container, 'bubbles', width, height,
    `${slate.label} seat outcome frequencies for ${runMeta.runName}`);
  const panel = ensure(svg, 'g', 'panel')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  drawPanelTitle(panel, system.label, innerWidth);
  drawSeatAxis(panel, x, seats, innerHeight, 'Seats won');

  // The row labels move when a model is switched off, so the axis transitions
  // with the bubbles it names.
  motion(ensure(panel, 'g', 'model-axis').classed('axis', true))
    .call(d3.axisLeft(y).tickFormat((id) => models.find((m) => m.id === id).label).tickSize(0));

  ensure(panel, 'g', 'bubbles').selectAll('circle.bubble')
    .data(records, (d) => `${d.mode}-${d.seats}`)
    .join(
      (enter) => enter.append('circle')
        .attr('class', 'bubble')
        .attr('data-mode', (d) => d.mode)
        .attr('fill', (d) => palette[d.mode] || '#898781')
        .attr('fill-opacity', 0.75)
        .attr('cx', (d) => x(d.seats))
        .attr('cy', (d) => y(d.mode))
        .attr('r', 0)
        .call((sel) => motion(sel).attr('r', (d) => radius(d.plans))),
      (update) => update
        .call((sel) => motion(sel)
          .attr('cx', (d) => x(d.seats))
          .attr('cy', (d) => y(d.mode))
          .attr('r', (d) => radius(d.plans))),
      // An exiting bubble's row has left the scale, so it collapses where it
      // stands rather than moving to a position that no longer exists.
      (exit) => exit.call((sel) => motion(sel).attr('r', 0).remove()),
    )
    .on('mousemove', (event, d) => tooltip.show(
      event,
      `<strong>${d.systemLabel}</strong><br>${d.slateLabel} · ${d.modeLabel}` +
      `${d.pooled ? ' (averaged across models)' : ''}<br>` +
      `${d.seats} seat${d.seats === 1 ? '' : 's'} in ${d3.format(',.1f')(d.plans)} plans ` +
      `(${d3.format('.1%')(d.share)})`,
    ))
    .on('mouseleave', () => tooltip.hide());

  // Each model's mean seat count as a line the full height of the plot, styled
  // as on the histogram: every model's mean can be read against every row, and
  // a shift when the ballot length changes shows as the whole line moving.
  // Thin and half-transparent so the lines don't hide the bubbles they cross;
  // the flag at the top is what the eye finds.
  drawMeanLines(panel, models.map((m) => ({
    id: m.id, label: m.label,
    mean: meanSeats(records.filter((r) => r.mode === m.id)),
    color: d3.color(palette[m.id] || '#898781').darker(1.2).formatHex(),
    y1: 0, y2: innerHeight,
  })).filter((d) => d.mean !== null), x, tooltip, { width: 1, opacity: 0.5, flag: true });

  drawReferenceLine(panel, x, slate.proportionalSeats, innerHeight, tooltip,
    slate.proportionalLabel);
  /*
   * One key for both figures in the pair: they draw the same marks (mean lines
   * and the proportionality line), so the bubble chart draws it for both, as a
   * full-width row under the pair. Kept inside the pair's row so it hides with
   * the figures when every group is shown. Outside a pair it falls back to
   * sitting under this chart alone.
   */
  const pair = container.node().closest('.figure-pair');
  const legendHost = pair
    ? ensure(d3.select(pair), 'div', 'figure-pair-legend')
      .classed('col-12', true).style('margin-top', '.25rem')
    : container;
  drawLegend(legendHost, slate.proportionalLabel, '▼ Mean seats, by voter model');

}
