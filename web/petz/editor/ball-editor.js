import { decodeLnzText, encodeLnzText } from "./lnz-text.js";
import { inspectLnzFields, changeLnzNumbers } from "./lnz-fields.js";
import { rotateRawPoint } from "../texture-orientation.js";
import { actorBasis, viewPoint } from "./view-basis.js";

// Tools > Editor (port addition): edits of an LNZ definition's ball and line tables, made as text changes that keep
// every other byte, and the geometry that turns a drag on the preview into native whole-number offsets. Added balls
// keep their IDs, parents precede children, omissions are native [Omissions] rows, and a removed line is commented
// out, never deleted.

function sectionRange(text, name) {
  const headings = [...text.matchAll(/^[ \t]*\[([^\]\r\n]+)\][^\r\n]*(?:\r\n|\r|\n|$)/gm)];
  const index = headings.findIndex(match => match[1].trim().toLowerCase() === name.toLowerCase());
  return index < 0 ? null : { start: headings[index].index + headings[index][0].length,
    end: headings[index + 1]?.index ?? text.length };
}

export function ballEditContext(bytes, baseCount, ballCount) {
  const fields = inspectLnzFields(bytes, { allowVariations: true });
  const base = fields.sections.get("ballz info") ?? [];
  if (base.length !== baseCount || fields.balls.length !== ballCount) {
    throw new Error("Ball editing requires the complete local ball tables. Select their defining LNZ resource.");
  }
  return fields;
}

function editableSection(text, name) {
  const range = sectionRange(text, name);
  if (range && text.slice(range.start, range.end).split(/\r\n|\r|\n/).some(line => line.trimStart().startsWith("#"))) {
    throw new Error(`Random branches in [${name}] must be resolved before changing its ball records.`);
  }
  return range;
}

function appendRows(text, name, rows) {
  if (!rows.length) return text;
  const commonRows = ["move", "linez"].includes(name.toLowerCase());
  const range = commonRows ? sectionRange(text, name) : editableSection(text, name);
  const newline = text.match(/\r\n|\r|\n/)?.[0] ?? "\n";
  let end = range?.end ?? text.length;
  if (commonRows && range) {
    let branchStart = null;
    for (const line of text.slice(range.start, range.end).matchAll(/[^\r\n]+/g)) {
      const content = line[0].split(";")[0].trim();
      if (content === "##") branchStart = null;
      else if (content.startsWith("#") && branchStart === null) branchStart = range.start + line.index;
    }
    // A trailing branch may end at the next section, not ##. Keep new common rows outside it.
    if (branchStart !== null) end = branchStart;
  }
  const before = text.slice(0, end), after = text.slice(end);
  return before + (before && !/[\r\n]$/.test(before) ? newline : "") +
    (range ? "" : `[${name}]${newline}`) + rows.join(newline) + newline + after;
}

function integer(value, min, max, label) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${label} must be a whole number from ${min} through ${max}.`);
  }
}

export function appendBall(bytes, baseCount, ballCount, parent, color) {
  ballEditContext(bytes, baseCount, ballCount);
  integer(ballCount, baseCount, 511, "Existing ball count");
  integer(parent, 0, ballCount - 1, "Parent");
  integer(color, 0, 255, "Color");
  const text = decodeLnzText(bytes);
  // Append only: existing IDs, reference fields and connection rows never move.
  const row = `${parent} 0 -20 0 ${color} -1 -1 0 0 -1 12 0 0 -1 -1`;
  return encodeLnzText(appendRows(text, "Add Ball", [row]));
}

export function positionBall(bytes, baseCount, ballCount, id, parent, offsets) {
  const fields = ballEditContext(bytes, baseCount, ballCount);
  editableSection(fields.text, "add ball");
  integer(id, baseCount, ballCount - 1, "Added ball");
  integer(parent, 0, id - 1, "Parent (must precede this ball)");
  if (!Array.isArray(offsets) || offsets.length !== 3) throw new Error("Position requires three local XYZ offsets.");
  offsets.forEach(value => integer(value, -32768, 32767, "Local offset"));
  return changeLnzNumbers(bytes, [parent, ...offsets].map((value, column) =>
    ({ token: fields.token("add ball", id - baseCount, column), value })));
}

export function omitBalls(bytes, baseCount, ballCount, ids, hide, inheritedHidden = []) {
  const fields = ballEditContext(bytes, baseCount, ballCount);
  if (!Array.isArray(ids) || !ids.length || typeof hide !== "boolean") throw new Error("Select balls to hide or restore.");
  ids.forEach(id => integer(id, 0, ballCount - 1, "Ball ID"));
  if (ids.some(id => id >= baseCount)) editableSection(fields.text, "add ball");
  const selected = new Set(ids), range = editableSection(fields.text, "omissions");
  if (hide) {
    const existing = new Set((fields.sections.get("omissions") ?? []).map(row => row.tokens[0]?.value));
    const preserve = range ? [] : inheritedHidden;
    preserve.forEach(id => integer(id, 0, ballCount - 1, "Inherited omitted ID"));
    return encodeLnzText(appendRows(fields.text, "Omissions",
      [...new Set([...preserve, ...ids])].filter(id => !existing.has(id)).map(String)));
  }
  if (!range) throw new Error("No local omissions to restore; select the definition containing the omission.");
  let changed = false;
  const section = fields.text.slice(range.start, range.end).replace(/(^|[\r\n])([^\r\n]+)/g, (match, newline, row) => {
    const value = row.split(";")[0].trim().match(/^([-+]?(?:\d+(?:\.\d*)?|\.\d+))(?:\s|,|$)/);
    if (!value || !selected.has(Number(value[1]))) return match;
    changed = true;
    return `${newline}; restored: ${row}`;
  });
  if (!changed) throw new Error("Selected balls have no local omissions. Inactive add groups cannot be restored this way.");
  return encodeLnzText(fields.text.slice(0, range.start) + section + fields.text.slice(range.end));
}

export function ballManipulation(bytes, base, id, mode) {
  return manipulationPlan(bytes, base, id, mode,
    ballEditContext(bytes, base.baseBallCount, base.baseBallCount + base.attachments.balls.length));
}

function manipulationPlan(bytes, base, id, mode, fields) {
  const count = base.baseBallCount, added = id >= count;
  integer(id, 0, fields.balls.length - 1, "Ball ID");
  if (!["move", "resize"].includes(mode)) throw new Error("Choose Move or Resize.");
  if (added || mode === "resize") editableSection(fields.text, added ? "add ball" : "ballz info");
  let values, token, moveIndex = -1, localMoves;
  if (mode === "resize") {
    editableSection(fields.text, "ball size override");
    token = fields.ballToken(id, "size");
    const effective = added ? base.attachments.balls[id - count].sizeValue : base.sizing.sizeOffsets[id];
    if (token.value !== effective) throw new Error("Size is inherited or overridden elsewhere; select its defining resource.");
    values = [token.value];
  } else if (added) {
    values = [1, 2, 3].map(column => fields.token("add ball", id - count, column).value);
  } else {
    localMoves = fields.sections.get("move");
    if (localMoves && (localMoves.length !== base.moves.length || localMoves.some((row, index) => {
      const move = base.moves[index];
      return row.tokens[0]?.value !== move.target ||
        (row.tokens[4]?.value ?? row.tokens[0]?.value) !== move.reference ||
        move.offset.some((value, axis) => value !== row.tokens[axis + 1]?.value);
    }))) throw new Error("Resolved Move rows do not match this definition.");
    moveIndex = base.moves.findLastIndex(move => move.target === id && move.reference === id);
    values = moveIndex < 0 ? [0, 0, 0] : [...base.moves[moveIndex].offset];
    if (moveIndex < 0 && base.moves.length >= 512) throw new Error("Move already contains 512 rules.");
  }
  function validate(next) {
    if (!Array.isArray(next) || next.length !== values.length) throw new Error("Invalid drag values.");
    next.forEach(value => integer(value, -32768, 32767, "Drag value"));
  }
  function movedRows(next) {
    const rows = base.moves.map(row => ({ ...row, offset: [...row.offset] }));
    if (moveIndex < 0) rows.push({ target: id, reference: id, offset: next });
    else rows[moveIndex].offset = next;
    return rows;
  }
  function apply(model, next) {
    validate(next);
    if (mode === "resize") {
      if (added) model.attachments.balls[id - count].sizeValue = next[0];
      else {
        for (const area of ["sizing", "head", "feet"]) model[area].sizeOffsets[id] = next[0];
        model.ageScales.anatomy.adult.sizeOffsets[id] = next[0];
      }
    } else if (added) model.attachments.balls[id - count].offset = [...next];
    else if (moveIndex >= 0) model.moves[moveIndex].offset = [...next];
    else if (next.some((value, axis) => value !== values[axis])) {
      if (model.moves.length >= 512) throw new Error("Move already contains 512 rules.");
      model.moves.push({ target: id, reference: id, offset: [...next] });
    }
  }
  return {
    values, apply,
    bytes(next) {
      validate(next);
      if (next.every((value, axis) => value === values[axis])) return bytes;
      if (mode === "resize") return changeLnzNumbers(bytes, [{ token, value: next[0] }]);
      if (added) return positionBall(bytes, count, fields.balls.length, id,
        fields.token("add ball", id - count, 0).value, next);
      if (localMoves && moveIndex >= 0) return changeLnzNumbers(bytes, next.map((value, axis) =>
        ({ token: fields.token("move", moveIndex, axis + 1), value })));
      const rows = !localMoves ? movedRows(next) : [{ target: id, reference: id, offset: next }];
      return encodeLnzText(appendRows(fields.text, "Move",
        rows.map(row => [row.target, ...row.offset, row.reference].join(" "))));
    },
    model(next) {
      validate(next);
      const model = structuredClone(base);
      apply(model, next);
      return syncManipulationModel(model);
    },
  };
}

function syncManipulationModel(model) {
  const count = model.baseBallCount, flattened = [];
  // Age metadata uses flattened attachments, while LNZ retains the original parent chain.
  model.attachments.balls.forEach(ball => {
    const parent = ball.parent >= count ? flattened[ball.parent - count] : null;
    flattened.push({ parent: parent?.parent ?? ball.parent,
      offset: ball.offset.map((value, axis) => (value + (parent?.offset[axis] ?? 0)) | 0),
      fuzz: ball.fuzz, sizeValue: ball.sizeValue });
  });
  model.ageScales.anatomy.adult.added = flattened;
  model.ageScales.anatomy.adult.moves = structuredClone(model.moves);
  return model;
}

export function groupManipulation(bytes, base, ids, mode) {
  if (!Array.isArray(ids) || ids.length < 2 || ids.length > 512 || new Set(ids).size !== ids.length) {
    throw new Error("Select two or more distinct balls for group editing.");
  }
  const fields = ballEditContext(bytes, base.baseBallCount, base.baseBallCount + base.attachments.balls.length);
  const plans = ids.map(id => manipulationPlan(bytes, base, id, mode, fields));
  const validate = values => {
    if (!Array.isArray(values) || values.length !== plans.length) throw new Error("Group values do not match the selection.");
  };
  return {
    values: plans.map(plan => plan.values),
    model(values) {
      validate(values);
      const model = structuredClone(base);
      plans.forEach((plan, index) => plan.apply(model, values[index]));
      return syncManipulationModel(model);
    },
    bytes(values) {
      validate(values);
      let result = bytes;
      const model = structuredClone(base);
      for (const [index, id] of ids.entries()) {
        const plan = ballManipulation(result, model, id, mode);
        result = plan.bytes(values[index]);
        plan.apply(model, values[index]);
      }
      return result;
    },
  };
}

function solveSystem(coefficients, values) {
  const count = values.length;
  const rows = coefficients.map((row, index) => [...row, values[index]]);
  if (rows.length !== count || rows.some(row => row.length !== count + 1 || row.some(value => !Number.isFinite(value)))) {
    throw new Error("Group movement requires finite, matching geometry constraints.");
  }
  const pivots = [];
  for (let column = 0; column < count; column++) {
    const rank = pivots.length;
    let pivot = rank;
    for (let row = rank + 1; row < count; row++) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row;
    }
    if (rank === count || Math.abs(rows[pivot][column]) < 1e-9) continue;
    [rows[rank], rows[pivot]] = [rows[pivot], rows[rank]];
    const divisor = rows[rank][column];
    for (let cell = column; cell <= count; cell++) rows[rank][cell] /= divisor;
    for (let row = rank + 1; row < count; row++) {
      const factor = rows[row][column];
      if (Math.abs(factor) < 1e-12) continue;
      for (let cell = column; cell <= count; cell++) rows[row][cell] -= factor * rows[rank][cell];
    }
    pivots.push(column);
  }
  if (rows.slice(pivots.length).some(row => Math.abs(row[count]) > 1e-7)) {
    throw new Error("These projected balls cannot move together with this selection. Include their projection anchors.");
  }
  const result = Array(count).fill(0);
  for (let row = pivots.length - 1; row >= 0; row--) {
    const column = pivots[row];
    result[column] = rows[row][count] - rows[row].slice(column + 1, count)
      .reduce((sum, value, offset) => sum + value * result[column + 1 + offset], 0);
  }
  if (coefficients.some((row, i) =>
    Math.abs(row.reduce((sum, value, j) => sum + value * result[j], 0) - values[i]) > 1e-6)) {
    throw new Error("Group projection constraints are numerically unstable; adjust the selection or projection.");
  }
  return result;
}

function groupGeometry(base, ids, frame) {
  const count = base.baseBallCount, added = base.attachments.balls;
  if (!Array.isArray(ids) || ids.length < 2 || ids.length > 512 || new Set(ids).size !== ids.length) {
    throw new Error("Group transforms require two or more distinct selected balls.");
  }
  ids.forEach(id => {
    integer(id, 0, count + added.length - 1, "Selected ball");
    if (id >= count && added[id - count].addGroup !== 0) throw new Error("Inactive utility balls cannot be moved as a group.");
  });
  integer(frame, 0, base.frameRotations.length - 1, "Animation frame");
  const columns = new Map(ids.map((id, column) => [id, column]));
  const influences = Array.from({ length: count + added.length }, (_, id) => {
    const row = Array(ids.length).fill(0);
    if (id < count && columns.has(id)) row[columns.get(id)] = 1;
    return row;
  });
  const project = rule => {
    const a = influences[rule.anchor], b = influences[rule.target], t = rule.percent / 100;
    influences[rule.target] = b.map((value, i) => a[i] + (value - a[i]) * t);
  };
  const baseRule = rule => rule.anchor < count && rule.target < count;
  base.projections.filter(baseRule).forEach(project);
  const rotations = [...base.frameRotations[frame]];
  added.forEach((ball, index) => {
    const id = count + index;
    if (!Number.isInteger(ball.parent) || ball.parent < 0 || ball.parent >= id) throw new Error("Invalid attachment parent chain.");
    influences[id] = [...influences[ball.parent]];
    if (columns.has(id)) influences[id][columns.get(id)] += 1;
    rotations[id] = rotations[ball.parent];
  });
  base.projections.filter(rule => !baseRule(rule)).forEach(project);
  const basis = id => [0, 1, 2].map(axis =>
    rotateRawPoint([0, 1, 2].map(i => i === axis ? 4096 : 0), rotations[id]).map(value => value / 4096));
  const matrices = ids.map(id => {
    const vectors = basis(id);
    return [0, 1, 2].map(axis => vectors.map(vector => vector[axis]));
  });
  return { influences: ids.map(id => influences[id]), matrices, basis };
}

// rotation: the view's actor rotation, which the drawn frames carry (view-basis.js actorBasis); scale: screen pixels per
// unit of a ball's offsets.
export function groupMovement(base, ids, frame, rotation, scale, active) {
  const geometry = groupGeometry(base, ids, frame);
  if (!ids.includes(active)) throw new Error("Choose a selected active ball.");
  if (!Number.isFinite(scale) || scale <= 0) throw new Error("Group movement requires a positive view scale.");
  // Solve the ordered native projection/parent graph so every selected point translates once.
  const weights = solveSystem(geometry.influences, ids.map(() => 1));
  const activeBasis = geometry.basis(active), view = actorBasis(rotation);
  const screen = v => viewPoint(v, view).slice(0, 2).map(value => value * scale);
  return (dx, dy, axis = "screen") => {
    let world;
    // The change of the model's coordinates the view turns into the drag, with no change of depth.
    if (axis === "screen") world = solveSystem(view, [dx / scale, dy / scale, 0]);
    else {
      const index = ["x", "y", "z"].indexOf(axis);
      if (index < 0) throw new Error("Unknown movement axis.");
      const direction = activeBasis[index], [x, y] = screen(direction), length = x * x + y * y;
      if (length < .0001) throw new Error("This local axis points into the view. Rotate the camera before dragging.");
      const amount = (x * dx + y * dy) / length;
      world = direction.map(value => value * amount);
    }
    return {
      offsets: geometry.matrices.map((matrix, index) => solveSystem(matrix, world.map(value => value * weights[index]))),
      screen: screen(world),
    };
  };
}

export function groupPivot(model, ids, frame, active, pivotMode) {
  if (!ids.length || !ids.includes(active)) throw new Error("Choose a selected active ball.");
  const points = ids.map(id => model.frames[frame][id]);
  const pivot = pivotMode === "active" ? [...model.frames[frame][active]]
    : pivotMode === "origin" ? [0, 0, 0]
      : pivotMode === "center" ? [0, 1, 2].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length) : null;
  if (!pivot) throw new Error("Choose a selection-center, active-ball or model-origin pivot.");
  return pivot;
}

// model: the drawn renderer's model, whose frames carry the view's actor rotation `rotation`. The pivot, the points and
// the targets are in those turned frames: the screen axis is their depth axis, a ball's local axis and a model axis are
// turned into them, and each ball's change is turned back into the model's coordinates.
export function groupLayout(base, model, ids, frame, active, pivotMode, rotation) {
  const geometry = groupGeometry(base, ids, frame);
  const pivot = groupPivot(model, ids, frame, active, pivotMode);
  const points = ids.map(id => [...model.frames[frame][id]]), scale = model.scaleStats.points / 256;
  if (!Number.isFinite(scale) || scale <= 0) throw new Error("Layout transforms require a positive model scale and a valid view.");
  const view = actorBasis(rotation), turned = vector => viewPoint(vector, view);
  return {
    pivot,
    transform(kind, amount, axis = "screen") {
      if (!["rotate", "scale", "mirror"].includes(kind) || !Number.isFinite(amount)) throw new Error("Invalid layout transformation.");
      if (kind === "scale" && amount <= 0) throw new Error("Layout scale must be greater than zero.");
      const axisIndex = ["x", "y", "z"].indexOf(axis);
      if (kind === "mirror" && axisIndex < 0) throw new Error("Choose a world X, Y or Z mirror axis.");
      if (axis !== "screen" && axisIndex < 0) throw new Error("Choose a screen or local rotation axis.");
      const vector = kind === "mirror" ? turned([0, 1, 2].map(i => i === axisIndex ? 1 : 0))
        : axis === "screen" ? [0, 0, 1] : turned(geometry.basis(active)[axisIndex]);
      const length = Math.hypot(...vector), unit = vector.map(value => value / length);
      const radians = amount * Math.PI / 180, c = Math.cos(radians), s = Math.sin(radians);
      const targets = points.map(point => {
        const v = point.map((value, axis) => value - pivot[axis]);
        if (kind === "scale") return v.map((value, axis) => pivot[axis] + value * amount);
        const dot = v.reduce((sum, value, axis) => sum + value * unit[axis], 0);
        // A mirror reflects across the plane through the pivot square to the model axis.
        if (kind === "mirror") return v.map((value, axis) => pivot[axis] + (value - 2 * dot * unit[axis]));
        const cross = [unit[1] * v[2] - unit[2] * v[1], unit[2] * v[0] - unit[0] * v[2],
          unit[0] * v[1] - unit[1] * v[0]];
        return v.map((value, axis) => pivot[axis] + value * c + cross[axis] * s + unit[axis] * dot * (1 - c));
      });
      const moves = targets.map((point, index) =>
        solveSystem(view, point.map((value, axis) => (value - points[index][axis]) / scale)));
      const world = [0, 1, 2].map(axis => solveSystem(geometry.influences, moves.map(move => move[axis])));
      return { targets, offsets: geometry.matrices.map((matrix, index) =>
        solveSystem(matrix, world.map(axis => axis[index]))) };
    },
  };
}

export function screenMovement(basis, dx, dy, axis = "screen") {
  if (axis !== "screen") {
    const index = ["x", "y", "z"].indexOf(axis);
    if (index < 0) throw new Error("Unknown movement axis.");
    const [x, y] = basis[index], length = x * x + y * y;
    if (length < 0.0001) throw new Error("This local axis points into the view. Rotate the camera before dragging.");
    return basis.map((_, i) => i === index ? (x * dx + y * dy) / length : 0);
  }
  const xx = basis.reduce((sum, [x]) => sum + x * x, 0);
  const xy = basis.reduce((sum, [x, y]) => sum + x * y, 0);
  const yy = basis.reduce((sum, [, y]) => sum + y * y, 0);
  const determinant = xx * yy - xy * xy;
  if (determinant < 0.0001) throw new Error("This ball cannot move freely in this view; choose a local axis or edit its projection.");
  const a = (yy * dx - xy * dy) / determinant, b = (xx * dy - xy * dx) / determinant;
  return basis.map(([x, y]) => x * a + y * b);
}

export function lineEditContext(bytes, baseCount, ballCount, lineCount) {
  const fields = ballEditContext(bytes, baseCount, ballCount);
  const rows = fields.sections.get("linez") ?? [];
  if (rows.length !== lineCount ||
      (!fields.sections.has("linez") && fields.sections.has("default linez file"))) {
    throw new Error("Linez are inherited. Select their defining LNZ resource before editing connections.");
  }
  return { fields, rows };
}

function lineEndpoints(fields, baseCount, ballCount, start, end) {
  integer(start, 0, ballCount - 1, "Line start");
  integer(end, 0, ballCount - 1, "Line end");
  if (start === end) throw new Error("A line needs two different balls.");
  if (start >= baseCount || end >= baseCount) editableSection(fields.text, "add ball");
}

export function connectBalls(bytes, baseCount, ballCount, lineCount, start, end) {
  const { fields, rows } = lineEditContext(bytes, baseCount, ballCount, lineCount);
  lineEndpoints(fields, baseCount, ballCount, start, end);
  const matches = rows.flatMap((row, index) => {
    const [a, b] = row.tokens.map(token => token.value);
    return (a === start && b === end) || (a === end && b === start) ? [index] : [];
  });
  if (matches.length > 1) throw new Error("Several common lines connect these balls. Choose the specific row in Linez.");
  if (matches.length) return { bytes, index: matches[0] };
  return { bytes: encodeLnzText(appendRows(fields.text, "Linez",
    [`${start} ${end} 0 -1 -1 -1 100 100`])), index: rows.length };
}

export function editLine(bytes, baseCount, ballCount, lineCount, index, values) {
  const { fields, rows } = lineEditContext(bytes, baseCount, ballCount, lineCount);
  integer(index, 0, rows.length - 1, "Line row");
  if (!Array.isArray(values) || values.length !== 8) throw new Error("A line requires eight native fields.");
  lineEndpoints(fields, baseCount, ballCount, values[0], values[1]);
  integer(values[2], -2147483648, 2147483647, "Line fuzz");
  for (const value of values.slice(3, 6)) integer(value, -1, 255, "Line palette index");
  for (const value of values.slice(6)) integer(value, 0, 2147483647, "Line taper percentage");
  return changeLnzNumbers(bytes, values.map((value, column) =>
    ({ token: fields.token("linez", index, column), value })));
}

export function removeLine(bytes, baseCount, ballCount, lineCount, index) {
  const { fields, rows } = lineEditContext(bytes, baseCount, ballCount, lineCount);
  integer(index, 0, rows.length - 1, "Line row");
  const start = rows[index].tokens[0]?.start;
  if (start === undefined) throw new Error("The selected line has no editable record.");
  const rowStart = Math.max(fields.text.lastIndexOf("\n", start - 1), fields.text.lastIndexOf("\r", start - 1)) + 1;
  return encodeLnzText(fields.text.slice(0, rowStart) + "; removed line: " + fields.text.slice(rowStart));
}
