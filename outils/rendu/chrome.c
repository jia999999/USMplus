// Rendu des pièces chromées de l'app (boule filetée et tubes), fond transparent.
// gcc -O3 -march=native -ffast-math chrome.c -lm -o chrome && ./chrome angle 498 570 > angle.pam
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static V v(float x, float y, float z) { V a = {x, y, z}; return a; }
static V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V norm(V a) { return mul(a, 1 / sqrtf(dot(a, a))); }
static V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static float mx(float a, float b) { return a > b ? a : b; }
static float mn(float a, float b) { return a < b ? a : b; }
static float ss(float a, float b, float x) { x = mx(0, mn(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
static float smax(float a, float b, float k) { float h = mx(k - fabsf(a - b), 0) / k; return mx(a, b) + h * h * k * .25f; }
static int scene;            // 0 : angle, 1 : boule seule, 2 : tube seul
static int inhole;
// t : position le long de l'axe, r : distance à l'axe
static float hole(float t, float r) { float th = .265f + .02f * sinf(t * 62); float c = mx(r - th, .12f - t); float ch = mx(r - (.265f + (t - .90f) * 1.1f), .86f - t); return mn(c, ch); }
// proportions mesurées sur photo : tube = 76 % de la boule, arrêté un peu avant elle (petit creux, sans bague)
static float tube(float t, float r) { return smax(r - .76f, .745f - t, .045f); }
static int mat;   // 0 : chrome, 1 : plastique noir, 2 : acier zingué
static float hexa(V p, float a) { float x = fabsf(p.x), z = fabsf(p.z); return mx(x, x * .5f + z * .8660254f) - a; }
static float screw(float y, float r, float top) { float th = .198f + .0125f * sinf(y * 92); return smax(mx(r - th, r - .215f + mx(0, y - top + .07f) * 1.1f), y - top, .02f); }
// distance 2D à un segment, et à un quadrilatère incliné
static float seg(float x, float y, float ax, float ay, float bx, float by) { float px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay, h = mx(0, mn(1, (px * dx + py * dy) / (dx * dx + dy * dy))); px -= dx * h; py -= dy * h; return sqrtf(px * px + py * py); }
static float para(float x, float y, float cx, float cy, float a, float b, float sk) { x -= cx; y -= cy; x -= y * sk; float qx = fabsf(x) - a, qy = fabsf(y) - b; return sqrtf(mx(qx, 0) * mx(qx, 0) + mx(qy, 0) * mx(qy, 0)) + mn(mx(qx, qy), 0); }
static float map(V p) {
  if (scene == 6) {   // connecteur couché : manchon en acier satiné, capuchon à gauche, vis à droite
    float x = p.x, r = sqrtf(p.y * p.y + p.z * p.z), a = atan2f(p.y - p.x * 0, p.z), sg = 1e3f;
    float sl = smax(r - 1.0f, fabsf(x) - 2.05f, .03f); sl = smax(sl, .84f - r, .02f);   // manchon creux
    static const float Q[8][2] = {{2.2f, .98f}, {1.25f, .86f}, {.42f, .60f}, {.30f, .78f}, {-.10f, .74f}, {-.98f, 1.02f}, {-1.20f, .92f}, {-2.2f, .92f}};
    for (int i = 0; i < 7; i++) sg = mn(sg, seg(x, a, Q[i][0], Q[i][1], Q[i + 1][0], Q[i + 1][1]) - .021f);
    float cut = mn(sg, mn(para(x, a, -.28f, .22f, .15f, .19f, .22f), para(x, a, .20f, -.12f, .15f, .19f, .22f)) - .02f);
    cut = mn(cut, sqrtf((x - 1.12f) * (x - 1.12f) + (a - .02f) * (a - .02f)) - .125f);      // petit trou
    float carve = mx(cut, .70f - r); inhole = 0;
    float in = mx(r - .72f, fabsf(x) - 1.78f);
    sl = smax(sl, -carve, .018f) * .8f;
    float cap = smax(smax(r - .985f + .012f * cosf(a * 34) * ss(-2.2f, -2.35f, x), fabsf(x + 2.33f) - .27f, .12f), -1e3f, .01f) * .8f;
    float th = .44f + .022f * sinf(x * 46), sc = smax(mx(r - th, r - .46f + mx(0, x - 2.62f) * 1.1f), x - 2.72f, .02f); sc = mx(sc, 1.f - x); sc = smax(sc, -mx(hexa(v(p.y, 0, p.z), .19f), 2.5f - x), .015f) * .7f;
    float dk = mn(mn(cap, sc), in); mat = sl < dk ? 3 : 1; return mn(sl, dk); }
  if (scene == 4 || scene == 5) {   // 4 : pied, 5 : pied d'angle ; base évasée, écrou à six pans, vis
    p.y += .90f; float r = sqrtf(p.x * p.x + p.z * p.z), y = p.y, u = mx(0, mn(1, (y - .20f) / .42f));
    float prof = .985f - .60f * powf(u, .62f);                       // flanc concave
    float base = smax(smax(r - (y < .2f ? 1.f : prof), y - .66f, .03f), -y, .06f) * .62f;
    if (scene == 5) base = smax(smax(smax(r - .645f, (r - .645f + (y - .44f) * 1.25f) * .62f, .05f), y - .60f, .03f), -y, .07f);   // base droite, épaule biseautée
    float nut = smax(smax(hexa(p, .365f), r - .43f + mx(0, y - 1.0f) * .55f, .035f), mx(y - 1.12f, .3f - y), .05f);
    nut = smax(nut, -mx(r - .275f, 1.06f - y), .02f);                // petit creux autour de la vis
    float pl = smax(base, -1e3f, .01f), sc = mx(screw(y, r, 1.93f), .9f - y) * .7f, k = .10f, h = mx(k - fabsf(pl - nut), 0) / k;
    pl = mn(pl, nut) - h * h * k * .25f; inhole = 0; mat = sc < pl ? 2 : 1; return mn(pl, sc); }
  mat = 0;
  if (scene == 3) {   // poignée de porte : bouton rond à peine bombé, couronne, fente de serrure
    float r = sqrtf(p.x * p.x + p.y * p.y), dome = sqrtf(dot(v(p.x, p.y, p.z + 2.6f), v(p.x, p.y, p.z + 2.6f))) - 2.9f;
    float knob = smax(smax(r - .80f, dome, .10f), -p.z - .3f, .02f);
    float rim = smax(smax(r - 1.0f, p.z - .10f, .10f), -p.z - .3f, .02f); rim = smax(rim, .86f - r, .05f);
    float base = mx(r - .95f, fabsf(p.z + .14f) - .10f), qx = fabsf(p.x) - .36f, slot = mx(sqrtf(mx(qx, 0) * mx(qx, 0) + p.y * p.y) - .085f, .06f - p.z);
    inhole = -slot > knob - .01f && knob < -.01f;
    knob = smax(knob, -slot, .03f); return mn(mn(knob, rim), base); }
  if (scene == 2) return sqrtf(p.y * p.y + p.z * p.z) - .76f;
  float rx = sqrtf(p.y * p.y + p.z * p.z), ry = sqrtf(p.x * p.x + p.z * p.z), rz = sqrtf(p.x * p.x + p.y * p.y);
  if (scene == 8) return (inhole = 0, sqrtf(dot(p, p)) - 1.0f);   // boule des schémas, sans ouverture visible
  if (scene == 7) { float d = sqrtf(dot(p, p)) - 1.0f, h = hole(p.z, rz), b = smax(d, -h, .05f); inhole = -h > d - .004f && d < -.02f; return b; }   // vue de face, ouverture vers nous
  float d = sqrtf(dot(p, p)) - 1.0f, h = mn(hole(p.x, rx), hole(p.z, rz));
  if (scene == 1) h = mn(h, hole(p.y, ry));
  float b = smax(d, -h, .035f); inhole = -h > d - .004f && d < -.02f;
  if (scene == 0) { float t = mn(tube(-p.x, rx), mn(tube(p.y, ry), tube(-p.y, ry))); if (t < b) { b = t; inhole = 0; } }
  return b; }
static V nrm(V p) { const float e = .0012f; return norm(v(map(add(p, v(e, 0, 0))) - map(add(p, v(-e, 0, 0))), map(add(p, v(0, e, 0))) - map(add(p, v(0, -e, 0))), map(add(p, v(0, 0, e))) - map(add(p, v(0, 0, -e))))); }
static float box(float a, float b, float c, float d, float s, float x, float y) { return ss(a - s, a + s, x) * (1 - ss(b - s, b + s, x)) * ss(c - s, c + s, y) * (1 - ss(d - s, d + s, y)); }
static V R, Up, F;
// Studio : pièce sombre, grandes boîtes à lumière, sol pierre comme le fond de l'app
static V env(V d) {
  float x = dot(d, R), y = dot(d, Up), z = -dot(d, F), az = atan2f(x, z), el = asinf(mx(-1, mn(1, y)));
  float g = .022f + .07f * ss(-.2f, 1.2f, el);
  V c = v(g, g * 1.01f, g * 1.05f);
  float floor = ss(-.42f, -1.15f, el); c = add(c, mul(v(.62f, .605f, .575f), floor * .60f));
  float a = box(-1.25f, -.52f, -.55f, 1.05f, .035f, az, el) * 1.5f       // grande boîte à gauche
          + box(.95f, 1.22f, -.7f, 1.0f, .03f, az, el) * .95f            // bande à droite
          + box(-.38f, .75f, .72f, 1.12f, .035f, az, el) * 1.35f         // plafonnier
          + box(1.75f, 2.7f, -.5f, .9f, .12f, az, el) * .5f + box(-2.9f, -1.9f, -.4f, .8f, .15f, az, el) * .55f;
  if (scene >= 7) { a = box(-1.45f, .12f, .12f, 1.15f, .14f, az, el) * 1.7f + box(1.25f, 1.7f, -.5f, .7f, .12f, az, el) * .45f + .30f * ss(.0f, 1.3f, el) * (1 - .8f * ss(1.6f, 2.3f, fabsf(az))) + .09f; }
  else if (scene >= 4) a += .42f * (1 - ss(.5f, 1.3f, fabsf(az)));
  if (scene == 3) a += (1 - ss(.55f, 1.25f, fabsf(az))) * (.16f + .62f * ss(-.55f, .5f, el + .22f * az)) * (el < .95f);   // grand réflecteur face à la poignée
  c = add(c, v(a, a, a * 1.015f)); return c; }
static int march(V o, V d, float *t) { float s = *t; for (int i = 0; i < 240; i++) { float m = map(add(o, mul(d, s))); if (m < .0006f) { *t = s; return 1; } s += m * .75f; if (s > 14) return 0; } return 0; }
static V trace(V o, V d, int *hit) {
  V col = v(0, 0, 0), k = v(1, 1, 1); *hit = 0;
  for (int b = 0; b < 5; b++) {
    float t = b ? .012f : 0; if (!march(o, d, &t)) { V e = env(d); if (b) col = add(col, v(k.x * e.x, k.y * e.y, k.z * e.z)); return col; }
    if (!b) *hit = 1;
    int M = mat;
    V p = add(o, mul(d, t)), n = nrm(p); map(p); int in = inhole;
    if (M == 3) {   // acier satiné : métal gris bleuté, reflet large
      V L1 = norm(add(add(mul(R, -.25f), mul(Up, .80f)), mul(F, -.62f))), L2 = norm(add(mul(Up, -.55f), mul(F, -.6f)));
      V r = add(d, mul(n, -2 * dot(n, d))); float s1 = powf(mx(0, dot(r, L1)), 7), s2 = powf(mx(0, dot(r, L2)), 5);
      float o1 = mx(0, mn(1, map(add(p, mul(n, .07f))) / .045f)), g = .085f + .20f * mx(0, dot(n, L1)) + .52f * s1 + .13f * s2 + .012f * sinf(p.x * 210) * s1;
      g *= .25f + .75f * o1; return add(col, v(g * .95f, g * .99f, g * 1.06f)); }
    if (M == 1) {   // plastique satiné : lumière diffuse douce et reflets étalés
      V L1 = norm(add(add(mul(R, -.55f), mul(Up, .75f)), mul(F, -.55f))), L2 = norm(add(add(mul(R, .9f), mul(Up, .25f)), mul(F, -.35f)));
      float c = mx(0, -dot(n, d)), fr = .04f + .5f * powf(1 - c, 4), up = .5f + .5f * dot(n, Up);
      V r = add(d, mul(n, -2 * dot(n, d))); float s1 = powf(mx(0, dot(r, L1)), 9), s2 = powf(mx(0, dot(r, L2)), 7);
      float o1 = mx(0, mn(1, map(add(p, mul(n, .12f))) / .075f)), g = (.010f + .020f * mx(0, dot(n, L1)) + .010f * up) + .085f * s1 + .045f * s2 + fr * (.10f + .22f * up);
      g *= .45f + .55f * o1; V e = v(g, g * 1.01f, g * 1.05f); return add(col, v(k.x * e.x, k.y * e.y, k.z * e.z)); }
    float c = mx(0, -dot(n, d)), f = .86f + .14f * powf(1 - c, 5);
    V tint = in && scene == 7 ? v(.16f, .16f, .165f) : M == 2 ? v(.80f, .84f, .86f) : in && scene == 3 ? v(.05f, .05f, .052f) : in ? v(.60f, .55f, .50f) : v(f * .985f, f * .99f, f);
    if (in) { float s = .05f * mx(0, dot(n, norm(add(Up, mul(F, -1))))); col = add(col, mul(k, s)); }
    k = v(k.x * tint.x, k.y * tint.y, k.z * tint.z); d = add(d, mul(n, 2 * dot(n, d) * -1)); o = add(p, mul(n, .004f)); }
  return add(col, mul(k, .03f)); }
int main(int c, char **a) {
  int W = atoi(a[2]), H = atoi(a[3]), S = 4; float half, cx = 0; V eye;
  if (!strcmp(a[1], "angle")) { scene = 0; eye = v(.80f, .52f, 1.0f); half = 1.86f; cx = -.43f; }
  else if (!strcmp(a[1], "boule")) { scene = 1; eye = v(1, .78f, 1.05f); half = 1.03f; }
  else if (!strcmp(a[1], "poignee")) { scene = 3; eye = v(-.10f, .30f, 1.0f); half = 1.04f; }
  else if (!strcmp(a[1], "pied")) { scene = 4; eye = v(.32f, .27f, 1.0f); half = 1.17f; }
  else if (!strcmp(a[1], "pied-angle")) { scene = 5; eye = v(.32f, .27f, 1.0f); half = 1.17f; }
  else if (!strcmp(a[1], "connecteur")) { scene = 6; eye = v(.30f, .17f, 1.0f); half = 1.42f; }
  else if (!strcmp(a[1], "schema-face")) { scene = 7; eye = v(.07f, .06f, 1.0f); half = 1.02f; }
  else if (!strcmp(a[1], "schema")) { scene = 8; eye = v(.07f, .06f, 1.0f); half = 1.02f; }
  else { scene = 2; eye = v(.0f, .32f, 1.0f); half = .76f; }
  F = mul(norm(eye), -1); R = norm(cross(F, v(0, 1, 0))); Up = cross(R, F);
  unsigned char *o = malloc(W * H * 4);
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    V s = v(0, 0, 0); int n = 0;
    for (int q = 0; q < S * S; q++) { float x = (2 * (i + (q % S + .5f) / S) - W) / H * half + cx, y = (H - 2 * (j + (q / S + .5f) / S)) / H * half; int h;
      V r = trace(add(add(mul(R, x), mul(Up, y)), mul(F, -6)), F, &h); if (h) { s = add(s, v(mn(r.x, 1), mn(r.y, 1), mn(r.z, 1))); n++; } }
    float *f = &s.x; for (int e = 0; e < 3; e++) { float u = n ? f[e] / n : 0; u = powf(u, 1 / 2.2f); o[(j * W + i) * 4 + e] = u * 255 + .5f; } o[(j * W + i) * 4 + 3] = n * 255 / (S * S); }
  printf("P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", W, H); fwrite(o, 4, W * H, stdout); return 0; }
