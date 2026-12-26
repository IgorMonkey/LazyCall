// The editor and the demo use the same path. Progress is stroke time, not
// a moving endpoint: the tangent and bend stay fixed as the ink appears.
export function inkArrow(ctx: CanvasRenderingContext2D, start: { x: number; y: number },
  end: { x: number; y: number }, weight: number, progress = 1) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (!length || progress <= 0) return;
  const bend = Math.min(length * .23, weight * 18);
  const head = Math.min(length * .36, weight * 7.6);
  const clamp = (x: number) => Math.min(1, Math.max(0, x));

  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(Math.atan2(dy, dx));
  // Mirror the bow near a canvas edge so a horizontal stroke can still be seen.
  const room = (sign: number) => {
    const x = start.x + .5 * dx + sign * dy / length * bend;
    const y = start.y + .5 * dy - sign * dx / length * bend;
    return Math.min(x, ctx.canvas.width - x, y, ctx.canvas.height - y);
  };
  if (room(1) < weight && room(-1) > room(1)) ctx.scale(1, -1);

  ctx.lineJoin = ctx.lineCap = "round";
  function curve(x: number, y: number, a: number, b: number, u: number, v: number, p: number) {
    if (p <= 0) return;
    const q = 1 - p;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(q*x + p*a, q*y + p*b, q*q*x + 2*q*p*a + p*p*u, q*q*y + 2*q*p*b + p*p*v);
  }
  ctx.beginPath();
  const t = clamp(progress / .74);
  curve(0, 0, length * .28, -bend * 1.65, length * .59, -bend * .79, clamp(t / .56));
  curve(length * .59, -bend * .79, length * .8, -bend * .21, length, 0, clamp((t - .56) / .44));
  ctx.translate(length, 0);
  ctx.rotate(Math.atan2(bend * .21, length * .2));
  // A single, slightly asymmetric return stroke with a rounded tip.
  curve(-head * .82, head * .56, -head * .46, head * .22, -head * .04, head * .055, clamp((progress - .74) / .11));
  curve(-head * .04, head * .055, head * .065, 0, -head * .05, -head * .055, clamp((progress - .85) / .035));
  curve(-head * .05, -head * .055, -head * .53, -head * .23, -head, -head * .42, clamp((progress - .885) / .115));
  ctx.strokeStyle = "#351b2175";
  ctx.lineWidth = weight * 1.85;
  ctx.stroke();
  ctx.strokeStyle = "#ff886e";
  ctx.lineWidth = weight * 1.18;
  ctx.stroke();
  ctx.restore();
}
