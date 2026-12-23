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
static float map(V p) {
  if (scene == 3) {   // poignée de porte : bouton rond à peine bombé, couronne, fente de serrure
    float r = sqrtf(p.x * p.x + p.y * p.y), dome = sqrtf(dot(v(p.x, p.y, p.z + 2.6f), v(p.x, p.y, p.z + 2.6f))) - 2.9f;
    float knob = smax(smax(r - .80f, dome, .10f), -p.z - .3f, .02f);
    float rim = smax(smax(r - 1.0f, p.z - .10f, .10f), -p.z - .3f, .02f); rim = smax(rim, .86f - r, .05f);
    float base = mx(r - .95f, fabsf(p.z + .14f) - .10f), qx = fabsf(p.x) - .36f, slot = mx(sqrtf(mx(qx, 0) * mx(qx, 0) + p.y * p.y) - .085f, .06f - p.z);
    inhole = -slot > knob - .01f && knob < -.01f;
    knob = smax(knob, -slot, .03f); return mn(mn(knob, rim), base); }
  if (scene == 2) return sqrtf(p.y * p.y + p.z * p.z) - .76f;
  float rx = sqrtf(p.y * p.y + p.z * p.z), ry = sqrtf(p.x * p.x + p.z * p.z), rz = sqrtf(p.x * p.x + p.y * p.y);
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
  if (scene == 3) a += (1 - ss(.55f, 1.25f, fabsf(az))) * (.16f + .62f * ss(-.55f, .5f, el + .22f * az)) * (el < .95f);   // grand réflecteur face à la poignée
  c = add(c, v(a, a, a * 1.015f)); return c; }
static int march(V o, V d, float *t) { float s = *t; for (int i = 0; i < 240; i++) { float m = map(add(o, mul(d, s))); if (m < .0006f) { *t = s; return 1; } s += m * .75f; if (s > 14) return 0; } return 0; }
static V trace(V o, V d, int *hit) {
  V col = v(0, 0, 0), k = v(1, 1, 1); *hit = 0;
  for (int b = 0; b < 5; b++) {
    float t = b ? .012f : 0; if (!march(o, d, &t)) { V e = env(d); if (b) col = add(col, v(k.x * e.x, k.y * e.y, k.z * e.z)); return col; }
    if (!b) *hit = 1;
    V p = add(o, mul(d, t)), n = nrm(p); map(p); int in = inhole;
    float c = mx(0, -dot(n, d)), f = .86f + .14f * powf(1 - c, 5);
    V tint = in && scene == 3 ? v(.05f, .05f, .052f) : in ? v(.60f, .55f, .50f) : v(f * .985f, f * .99f, f);
    if (in) { float s = .05f * mx(0, dot(n, norm(add(Up, mul(F, -1))))); col = add(col, mul(k, s)); }
    k = v(k.x * tint.x, k.y * tint.y, k.z * tint.z); d = add(d, mul(n, 2 * dot(n, d) * -1)); o = add(p, mul(n, .004f)); }
  return add(col, mul(k, .03f)); }
int main(int c, char **a) {
  int W = atoi(a[2]), H = atoi(a[3]), S = 4; float half, cx = 0; V eye;
  if (!strcmp(a[1], "angle")) { scene = 0; eye = v(.80f, .52f, 1.0f); half = 1.86f; cx = -.43f; }
  else if (!strcmp(a[1], "boule")) { scene = 1; eye = v(1, .78f, 1.05f); half = 1.03f; }
  else if (!strcmp(a[1], "poignee")) { scene = 3; eye = v(-.10f, .30f, 1.0f); half = 1.04f; }
  else { scene = 2; eye = v(.0f, .32f, 1.0f); half = .76f; }
  F = mul(norm(eye), -1); R = norm(cross(F, v(0, 1, 0))); Up = cross(R, F);
  unsigned char *o = malloc(W * H * 4);
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    V s = v(0, 0, 0); int n = 0;
    for (int q = 0; q < S * S; q++) { float x = (2 * (i + (q % S + .5f) / S) - W) / H * half + cx, y = (H - 2 * (j + (q / S + .5f) / S)) / H * half; int h;
      V r = trace(add(add(mul(R, x), mul(Up, y)), mul(F, -6)), F, &h); if (h) { s = add(s, v(mn(r.x, 1), mn(r.y, 1), mn(r.z, 1))); n++; } }
    float *f = &s.x; for (int e = 0; e < 3; e++) { float u = n ? f[e] / n : 0; u = powf(u, 1 / 2.2f); o[(j * W + i) * 4 + e] = u * 255 + .5f; } o[(j * W + i) * 4 + 3] = n * 255 / (S * S); }
  printf("P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", W, H); fwrite(o, 4, W * H, stdout); return 0; }
