/* -*- mode: js; js-indent-level: 4; indent-tabs-mode: nil; -*- */

/* Warning; this is ES5 javascript. You can't do let, don't use => () functions. It looks like this. has problems, too, at least inside of callbacks */
   
/*
 * Interface to C
 */

print("js: Starting init");

function __draw_hline(x1, x2, y, color) {
  var temp;

  if (x1 > x2) {
    temp = x1;
    x1 = x2;
    x2 = temp;
  }

  for (var x = x1; x <= x2; x++) {
    __set_pixel(x, y, color);
  }
}

function __fill_rect(x1, y1, x2, y2, color) {
  var temp;

  if (x1 > x2) {
    temp = x1;
    x1 = x2;
    x2 = temp;
  }
  if (y1 > y2) {
    temp = y1;
    y1 = y2;
    y2 = temp;
  }

  for (var y = y1; y <= y2; y++) {
    __draw_hline(x1, x2, y, color);
  }
}

var __redraw = 0;
var __last_t = -1;
function __step(i) {
  __run_timers();
  if (__redraw > 0) {
    __redraw = 0;
    return 1;
  }
  return 0;
}

function __touch(d, x, y) {
  drag = {}
  drag.b = d;
  drag.x = x;
  drag.y = y;
  __onTouch(drag);
  return 0;
}

function __key(press, v) {
    /* FIXME: going through Bangle.on would be nicer */
    print('Key:', press, v);
    App.key(press, v);
  return 0;
}

/*
 * Timers
 */

var __timers = [];
var __nextTimerId = 1;

function __add_timer(callback, delay, repeating, args) {
    var id = __nextTimerId++;

    delay = Math.max(0, Number(delay) || 0);

    __timers.push({
        id: id,
        callback: callback,
        args: args,
        delay: delay,
        repeating: repeating,
        nextRun: Date.now() + delay,
        active: true
    });

    return id;
}

function setTimeout(callback, delay) {
    var args = Array.prototype.slice.call(arguments, 2);
    return __add_timer(callback, delay, false, args);
}

function setInterval(callback, delay) {
    var args = Array.prototype.slice.call(arguments, 2);
    return __add_timer(callback, delay, true, args);
}

function clearTimeout(id) {
    for (var i = 0; i < __timers.length; i++) {
        if (__timers[i].id === id) {
            __timers[i].active = false;
            break;
        }
    }
}

function clearInterval(id) {
    clearTimeout(id);
}

function __run_timers() {
    var now = Date.now();
    var dueTimers = [];
    var i, timer;

    // Snapshot due timers.
    for (i = 0; i < __timers.length; i++) {
        timer = __timers[i];

        if (timer.active && now >= timer.nextRun) {
            dueTimers.push(timer);
        }
    }

    // Execute callbacks.
    for (i = 0; i < dueTimers.length; i++) {
        timer = dueTimers[i];

        if (!timer.active) {
            continue;
        }

        if (timer.repeating) {
            timer.nextRun = Date.now() + timer.delay;
        } else {
            timer.active = false;
        }

        try {
            timer.callback.apply(null, timer.args);
        } catch (error) {
            if (typeof console !== "undefined") {
                console.error("Timer callback error:", error);
            }
        }
    }

    // Cleanup inactive timers.
    for (i = __timers.length - 1; i >= 0; i--) {
        if (!__timers[i].active) {
            __timers.splice(i, 1);
        }
    }
}

/*
 * Graphics tests / example; they should go to module somewhere
 */

var __ink_color = 0;

function now() { __redraw = 1; }

function sink(x, y) {
  __set_pixel(x, y, __ink_color);
}

function bink(x, y) {
  __set_pixel(x, y, __ink_color);
  __set_pixel(x + 1, y, __ink_color);
  __set_pixel(x, y + 1, __ink_color);
  __set_pixel(x + 1, y + 1, __ink_color);
}

function cls() {
  var color = __ink_color;
  for (var y = 0; y < __screen_height; y++) {
    for (var x = 0; x < __screen_width; x++) {
      __set_pixel(x, y, color);
    }
  }
  __redraw = 1;
  __ink_color = 1 - color;
  now();
}

function glyph() {
  var w = __screen_width, h = __screen_height;
  var steps = Math.max(w, h);
  if (steps > 1) {
    for (var i = 0; i < steps; i++) {
      var x = Math.floor(i * (w - 1) / (steps - 1));
      var y = Math.floor(i * (h - 1) / (steps - 1));
      sink(x, y);
      sink(x, h - 1 - y);
    }
  }

  var cx = (w - 1) / 2, cy = (h - 1) / 2;
  var radius = Math.floor(Math.min(w, h) / 4);
  var thickness = 1.5;
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < w; x++) {
      var dx = x - cx, dy = y - cy;
      var distance = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(distance - radius) <= thickness) sink(x, y);
    }
  }
  now();
}

function grey() {
  for (var y = 0; y < __screen_height; y++) {
    for (var x = 0; x < __screen_width; x++) {
      if (((x + y) % 2) !== 0) sink(x, y);
    }
  }
  now();
}


/*
 * Graphics implementation
 *
 */

//g.getWidth = function() { return ; };
//g.getHeight = function() { return ; };

var __W = __screen_width;
var __H = __screen_height;
var __BPP = 1;
var __color;
var __bgColor;

function __draw_hline(x1, x2, y, color) {
  var t;
  var x;

  if (x1 > x2) {
    t = x1;
    x1 = x2;
    x2 = t;
  }

  y = Math.round(y);
  x1 = Math.ceil(x1);
  x2 = Math.floor(x2);

  if (y < 0 || y >= __H) return;
  if (x1 < 0) x1 = 0;
  if (x2 >= __W) x2 = __W - 1;

  for (x = x1; x <= x2; x++)
    __set_pixel(x, y, color);
}

function __fill_rect(x1, y1, x2, y2, color) {
  var t;
  var y;

  if (x1 > x2) {
    t = x1; x1 = x2; x2 = t;
  }
  if (y1 > y2) {
    t = y1; y1 = y2; y2 = t;
  }

  for (y = Math.ceil(y1); y <= Math.floor(y2); y++)
    __draw_hline(x1, x2, y, color);
}

function __draw_line(x1, y1, x2, y2, color) {
  var dx = Math.abs(x2 - x1);
  var sx = x1 < x2 ? 1 : -1;
  var dy = -Math.abs(y2 - y1);
  var sy = y1 < y2 ? 1 : -1;
  var err = dx + dy;
  var e2;

  x1 = Math.round(x1);
  y1 = Math.round(y1);
  x2 = Math.round(x2);
  y2 = Math.round(y2);

  while (true) {
    __set_pixel(x1, y1, color);
    if (x1 === x2 && y1 === y2) break;

    e2 = 2 * err;
    if (e2 >= dy) { err += dy; x1 += sx; }
    if (e2 <= dx) { err += dx; y1 += sy; }
  }
}

function __make_color(r, green, b) {
  if (green >= 0.5)
    return 1;
  return 0;
}

function __ellipse(x1, y1, x2, y2, filled, color) {
  var left = Math.min(x1, x2);
  var right = Math.max(x1, x2);
  var top = Math.min(y1, y2);
  var bottom = Math.max(y1, y2);
  var cx = (left + right) / 2;
  var cy = (top + bottom) / 2;
  var rx = (right - left) / 2;
  var ry = (bottom - top) / 2;
  var y;
  var q;
  var half;
  var x;

  if (rx === 0 || ry === 0) {
    if (filled) __fill_rect(left, top, right, bottom, color);
    else {
      __draw_line(left, top, right, bottom, color);
      __draw_line(left, bottom, right, top, color);
    }
    return;
  }

  for (y = Math.ceil(top); y <= Math.floor(bottom); y++) {
    q = 1 - ((y - cy) * (y - cy)) / (ry * ry);
    if (q < 0) continue;

    half = rx * Math.sqrt(q);
    if (filled) {
      __draw_hline(Math.ceil(cx - half), Math.floor(cx + half), y, color);
    } else {
      __set_pixel(Math.round(cx - half), y, color);
      __set_pixel(Math.round(cx + half), y, color);
    }
  }

  if (!filled) {
    for (x = Math.ceil(left); x <= Math.floor(right); x++) {
      q = 1 - ((x - cx) * (x - cx)) / (rx * rx);
      if (q >= 0) {
        half = ry * Math.sqrt(q);
        __set_pixel(x, Math.round(cy - half), color);
        __set_pixel(x, Math.round(cy + half), color);
      }
    }
  }
}

function __polygon(poly, closed, filled, color) {
  var n = Math.floor(poly.length / 2);
  var i;
  var j;
  var x1;
  var y1;
  var x2;
  var y2;
  var ymin;
  var ymax;
  var y;
  var xs;
  var k;
  var tmp;

  if (n < 2) return;

  if (!filled) {
    for (i = 0; i < n - 1; i++) {
      __draw_line(poly[i * 2], poly[i * 2 + 1],
                  poly[i * 2 + 2], poly[i * 2 + 3], color);
    }
    if (closed) {
      __draw_line(poly[(n - 1) * 2], poly[(n - 1) * 2 + 1],
                  poly[0], poly[1], color);
    }
    return;
  }

  ymin = ymax = poly[1];
  for (i = 1; i < n; i++) {
    y = poly[i * 2 + 1];
    if (y < ymin) ymin = y;
    if (y > ymax) ymax = y;
  }

  for (y = Math.ceil(ymin); y <= Math.floor(ymax); y++) {
    xs = [];

    for (i = 0; i < n; i++) {
      j = (i + 1) % n;
      x1 = poly[i * 2];
      y1 = poly[i * 2 + 1];
      x2 = poly[j * 2];
      y2 = poly[j * 2 + 1];

      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y))
        xs.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
    }

    xs.sort(function (a, b) { return a - b; });

    for (k = 0; k + 1 < xs.length; k += 2)
      __draw_hline(Math.ceil(xs[k]), Math.floor(xs[k + 1]), y, color);
  }
}

var g = {
  setPixel: function (x, y) {
    __set_pixel(x, y, __color);
    return g;
  },

  clear: function (reset) {
    if (reset) g.reset();
    __fill_rect(0, 0, __W, __H, __bgColor);
    return g;
  },

  clearRect: function (x1, y1, x2, y2) {
    __fill_rect(x1, y1, x2, y2, __bgColor);
    return g;
  },

  drawCircle: function (x, y, rad) { // FIXME: broken
    var points = [];
    var steps = Math.max(12, Math.ceil(2 * Math.PI * Math.abs(rad) * 2));
    var i;
    var a;

    for (i = 0; i < steps; i++) {
      a = 2 * Math.PI * i / steps;
      points.push(x + Math.cos(a) * rad);
      points.push(y + Math.sin(a) * rad);
    }

    __polygon(points, true, false, __color);
    return g;
  },

  drawEllipse: function (x1, y1, x2, y2) {
    __ellipse(x1, y1, x2, y2, false, __color);
    return g;
  },

  drawLine: function (x1, y1, x2, y2) {
    __draw_line(x1, y1, x2, y2, __color);
    return g;
  },

  drawPoly: function (poly, closed) {
    __polygon(poly, !!closed, false, __color);
    return g;
  },

  drawRect: function (x1, y1, x2, y2) {
    __draw_hline(x1, x2, y1, __color);
    __draw_hline(x1, x2, y2, __color);
    __draw_line(x1, y1, x1, y2, __color);
    __draw_line(x2, y1, x2, y2, __color);
    return g;
  },

  fillCircle: function (x, y, rad) {
    var yy;
    var half;
    rad = Math.abs(rad);

    for (yy = Math.ceil(y - rad); yy <= Math.floor(y + rad); yy++) {
      half = rad * Math.sqrt(Math.max(
        0, 1 - ((yy - y) * (yy - y)) / (rad * rad || 1)
      ));
      __draw_hline(Math.ceil(x - half), Math.floor(x + half), yy, __color);
    }
    return g;
  },

  fillEllipse: function (x1, y1, x2, y2) {
    __ellipse(x1, y1, x2, y2, true, __color);
    return g;
  },

  fillPoly: function (poly) {
    __polygon(poly, true, true, __color);
    return g;
  },

  fillRect: function (x1, y1, x2, y2) {
    __fill_rect(x1, y1, x2, y2, __color);
    return g;
  },

  flip: function (all) {
    return g;
  },

  getBgColor: function () { return __bgColor; },
  getBPP: function () { return __BPP; },
  getColor: function () { return __color; },
  getHeight: function () { return __H; },

  getPixel: function (x, y) {
    return __get_pixel(x, y);
  },

  getWidth: function () { return __W; },

  reset: function () {
    __color = 0;
    __bgColor = 1;
    return g;
  },

  setBgColor: function (r, green, b) {
    __bgColor = __make_color(r, green, b);
    return g;
  },

  setColor: function (r, green, b) {
    __color = __make_color(r, green, b);
    return g;
  },

  setPixel: function (x, y, col) {
    __set_pixel(x, y, col === undefined ? __color : col);
    return g;
  }
};

var __font3x5 = {
  "A":"2,5,7,5,5", "B":"6,5,6,5,6", "C":"3,4,4,4,3",
  "D":"6,5,5,5,6", "E":"7,4,6,4,7", "F":"7,4,6,4,4",
  "G":"3,4,5,5,3", "H":"5,5,7,5,5", "I":"7,2,2,2,7",
  "J":"1,1,1,5,2", "K":"5,5,6,5,5", "L":"4,4,4,4,7",
  "M":"5,7,7,5,5", "N":"5,7,7,7,5", "O":"2,5,5,5,2",
  "P":"6,5,6,4,4", "Q":"2,5,5,3,1", "R":"6,5,6,5,5",
  "S":"3,4,2,1,6", "T":"7,2,2,2,2", "U":"5,5,5,5,7",
  "V":"5,5,5,5,2", "W":"5,5,7,7,5", "X":"5,5,2,5,5",
  "Y":"5,5,2,2,2", "Z":"7,1,2,4,7",

  "0":"7,5,5,5,7", "1":"2,6,2,2,7", "2":"6,1,7,4,7",
  "3":"6,1,3,1,6", "4":"5,5,7,1,1", "5":"7,4,6,1,6",
  "6":"3,4,7,5,7", "7":"7,1,2,2,2", "8":"7,5,7,5,7",
  "9":"7,5,7,1,6",

  "-":"0,0,7,0,0", "_":"0,0,0,0,7", ".":"0,0,0,0,2",
  ":":"0,2,0,2,0", "!":"2,2,2,0,2", "?":"6,1,2,0,2",
  "/":"1,1,2,4,4", "+":"0,2,7,2,0", " ":"0,0,0,0,0"
};

var __fontScale = 1;
var __fontAlignX = -1;
var __fontAlignY = -1;

function __glyphWidth() {
  return 4 * __fontScale; // 3 pixels plus one-pixel spacing, scaled
}

function __draw_glyph(ch, x, y) {
  var rows = __font3x5[ch] || __font3x5[" "];
  var row;
  var col;
  var bit;
  var sx;
  var sy;

  rows = rows.split(",");

  for (row = 0; row < 5; row++) {
    for (col = 0; col < 3; col++) {
      bit = 1 << (2 - col);
      if ((parseInt(rows[row], 10) & bit) !== 0) {
        for (sy = 0; sy < __fontScale; sy++) {
          for (sx = 0; sx < __fontScale; sx++) {
            __set_pixel(
              x + col * __fontScale + sx,
              y + row * __fontScale + sy,
              __color
            );
          }
        }
      }
    }
  }
}

g.setFont = function (name, size) {
  size = size / 6;
  __fontScale = Math.max(1, Math.floor(size || 1));
  return g;
};

g.setFontAlign = function (x, y) {
  __fontAlignX = x || 0;
  __fontAlignY = y || 0;
  return g;
};

g.drawString = function (text, x, y) {
  var s = String(text);
  var width = s.length ? (s.length * 4 - 1) * __fontScale : 0;
  var height = 5 * __fontScale;
  var i;
  var ch;

  if (__fontAlignX === 0) x -= width / 2;
  else if (__fontAlignX > 0) x -= width;

  if (__fontAlignY === 0) y -= height / 2;
  else if (__fontAlignY > 0) y -= height;

  x = Math.round(x);
  y = Math.round(y);

  for (i = 0; i < s.length; i++) {
    ch = s.charAt(i).toUpperCase();
    __draw_glyph(ch, x + i * 4 * __fontScale, y);
  }

  return g;
};

g.wrapString = function (text, maxWidth) {
  var words = String(text).split(/\s+/);
  var lines = [];
  var line = "";
  var word;
  var candidate;
  var maxChars = Math.floor(maxWidth / (4 * __fontScale));

  if (maxChars < 1) maxChars = 1;

  for (var i = 0; i < words.length; i++) {
    word = words[i];
    candidate = line ? line + " " + word : word;

    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }

  if (line) lines.push(line);
  return lines;
};

/*
 * Ink/special support for T-Dev-Max
 */

var ink = {
    color: 0, /* ink color */
    isInk: function () { return true; },
    setColor: function () {
        g.setBgColor(1-this.color, 1-this.color, 1-this.color);
        g.setColor(this.color, this.color, this.color);
    },
    /* Careful -- with this, you can easily break the "only draw once" assumption */
    setBgColor: function () {
        g.setColor(1-this.color, 1-this.color, 1-this.color);
    },    
    cls: function () {
        g.fillRect(0, 0, g.getWidth(), g.getHeight());
        this.color = 1-this.color;
        this.setColor();
    },
    now: function () { __redraw = 1; }
};

/*
 * Input and dummy functions
 */

var bangle_on_map = {}

function bangle_on(event, callback) {
  bangle_on_map[event] = callback;
  if (event == "lock")
    callback();
}

function bangle_setUI(map) {
  if (map.drag) {
    bangle_on_map['drag'] = map.drag;
  }
}

function __onTouch(drag) {
  var d = bangle_on_map['drag'];
  if (d) {
    d(drag);
  }
  var d = bangle_on_map['touch'];
  if (d) {
    d(drag.b, drag);
  }
}

// Some functionality is available in pavel's Espruino tree
Bangle = {};
Bangle.setGPSPower = function () { print("setGPSpower() not implemented"); };
Bangle.loadWidgets = function () { };
Bangle.drawWidgets = function () { };
Bangle.setUI =  bangle_setUI;
Bangle.project = function () { print("project unimplemented, available elsewhere") };
Bangle.isCharging = function () { return false; }
Bangle.isCompassOn = function () { return false; }
Bangle.setCompassPower = function (v) {}
Bangle.getAccel = function (v) { print("getAccel() not implemented"); }
Bangle.on = bangle_on;
Bangle.buzz = function (v) { print("Buzz requested"); }
Bangle.getGPSFix = function () { print("gps not implemented"); }
Bangle.getCompass = function () { print("compass not implemented"); }
Bangle.isLocked = function() { return false; }
Bangle.getHealthStatus = function() { return { steps : 1234 } }
Bangle.http = function () { print("http not implemented, available elsewhere"); }
Puck = {}
Puck.light = function () { print("light not implemented"); }
WIDGETS = false;
E = {};
E.getBattery = function () { return 100; }
const BTN1 = 1;

g.reset();

/*
   Modem handling functionality
*/

var at = {
    state: 0,
    callback: null,
    data: [],
    command: "NEVER",
    last_ok: 0,
    last_status: {},
    last_details: {},
    powersave: 1,
    
    sanitize: function(str) {
        return str.replace(/[^\x20-\x7E]/g, "_");
    },
    
    parse_status: function(msg) {
        if (!msg.startsWith("+CPSI:")) {
            return null;
        }

        const fields = msg.substring(6).trim().split(",");

        const status = {
            mode: fields[0],
            operation: fields[1]
        };

        const details = {};

        status.available = false;
        
        if (status.mode === "NO SERVICE") {
            return status;
        }

        if (status.operation === "Online") {
            status.available = true;
            this.last_ok = Date.now();
        }

        // Parse MCC-MNC
        const plmn = (fields[2] || "").split("-");

        status.mcc = plmn[0] || null;
        status.mnc = plmn[1] || null;

        if (status.mode === "LTE") {
            Object.assign(details, {
                lac: fields[3],
                cell_id: fields[4],
                physical_cell_id: fields[5],
                band: fields[6],
                earfcn: fields[7],
                downlink_bandwidth: fields[8],
                uplink_bandwidth: fields[9],
                rsrq: fields[10],
                rsrp: fields[11],
                rssi: fields[12],
                rssnr: fields[13]
            });
        }
        else if (status.mode === "GSM") {
            Object.assign(details, {
                lac: fields[3],
                cell_id: fields[4],
                arfcn: fields[5],
                rxlev: fields[6],
                track_lo_adjust: fields[7],
                c1_c2: fields[8]
            });
        }
        else if (status.mode === "WCDMA") {
            Object.assign(details, {
                lac: fields[3],
                cell_id: fields[4],
                band: fields[5],
                psc: fields[6],
                frequency: fields[7],
                ssc: fields[8],
                ecio: fields[9],
                rscp: fields[10],
                quality: fields[11],
                rxlev: fields[12],
                txpwr: fields[13]
            });
        }

        print(status, details);
        //        var msg = status.operation + "," + status.mode + "," + status.mcc + status.mnc;
        if (this.last_status.operation != status.operation)
            PhoneScreen.newMsg(status.operation);
        if (this.last_status.mode != status.mode)
            PhoneScreen.newMsg(status.mode);
        if (this.last_status.mcc+this.last_status.mnc != status.mcc+status.mnc)
            PhoneScreen.newMsg(status.mcc+" "+status.mnc);

        this.last_status = status;
        this.last_details = details;
        
        return status;
    },

    parse_time: function(input) {

        var match = input.match(
            /(\d{2})\/(\d{2})\/(\d{2}),(\d{2}):(\d{2}):(\d{2})([+-])(\d{2}),(\d)/
        );

        if (!match) {
            throw new Error("Invalid QLTS format");
        }

        var yy   = match[1];
        var MM   = match[2];
        var dd   = match[3];
        var hh   = match[4];
        var mm   = match[5];
        var ss   = match[6];
        var sign = match[7];
        var tz   = match[8];
        var dst  = match[9];

        const year = 2000 + Number(yy);
        const month = Number(MM) - 1;

        const offsetMinutes =
              (sign === "+" ? 1 : -1) * Number(tz) * 15;

        const localTime = Date.UTC(
            year,
            month,
            Number(dd),
            Number(hh),
            Number(mm),
            Number(ss)
        );

        var res = Math.floor(
            (localTime - offsetMinutes * 60 * 1000) / 1000
        );

        print("unix time", res, "minutes offset", offsetMinutes);
        __set_hardware(1, res);
    },

    period: 60000, /* msec */
    periodic: function() {
        var now = Date.now();
        if ((now - this.last_ok) > at.period * 1.2)
            PhoneScreen.newMsg("!gone!");
        print("p0: Wake modem?");
        __write_at(0, "\n"); /* Wake modem from powersave if any */
        setTimeout(at.periodic_1, 1000);
    },
    
    periodic_1: function() {
        print("p1: Status?");
        at.cmd("AT+CPSI?", at.periodic_2);
    },

    periodic_2: function() {
        print("p2: Back to powersave?");
        if (at.powersave > 0)
            at.cmd("AT+CSCLK=2", at.periodic_3);
    },

    periodic_3: function() {
        print("P3: enter powersave?\n");
        if (at.powersave > 1)
            __enter_sleep(this.period, 3);
    },

    weather: function() {
        print("Weather: HTTP init");
        at.cmd("AT+HTTPINIT", at.weather_1);
    },

    weather_1: function() {
        print("Weather: Set URL");

        at.cmd(
            'AT+HTTPPARA="URL","http://api.open-meteo.com/v1/forecast?latitude=50.0755&longitude=14.4272&current=temperature_2m,relative_humidity_2m"',
            at.weather_2
        );
    },

    weather_2: function() {
        print("Weather: HTTP GET");
        at.cmd("AT+HTTPACTION=0", at.weather_3);
    },

    weather_3: function() {
        print("Weather: Wait for HTTPACTION");

        // HTTPACTION is usually an asynchronous URC.
        // Wait until modem reports HTTP status and response length.
        setTimeout(at.weather_4, 10000);
    },

    weather_4: function() {
        print("Weather: Read response");

        // Example response length: 450 bytes
        at.cmd("AT+HTTPREAD=0,120", at.weather_5);
    },

    weather_5: function(response) {
        print("Weather: Process JSON");

        print(response);

        // Extract JSON from modem response.
        // Adapt this part to the actual response format
        // returned by your at.cmd() implementation.

        var jsonStart = response.indexOf("{");
        var jsonEnd = response.lastIndexOf("}");

        if (jsonStart >= 0 && jsonEnd > jsonStart) {
            var jsonText = response.substring(jsonStart, jsonEnd + 1);

            try {
                var data = JSON.parse(jsonText);

                print("Latitude: " + data.latitude);
                print("Longitude: " + data.longitude);

                if (data.current) {
                    print("Temperature: " +
                          data.current.temperature_2m + " C");

                    print("Humidity: " +
                          data.current.relative_humidity_2m + " %");
                }
            }
            catch (e) {
                print("Weather: JSON parse error");
            }
        }

        print("Weather: HTTP cleanup");
        at.cmd("AT+HTTPTERM", at.weather_done);
    },

    weather_done: function() {
        print("Weather: Finished");
    },

    ping: function() {
        print("Ping: Start");

        at.cmd('AT+CPING="8.8.8.8",1,1,64,1000,10000,255',
               at.ping_1);
    },

    ping_1: function() {
        print("Ping: Command accepted");

        // FIXME: should catch ping output.
        // Wait for asynchronous +CPING response
        setTimeout(at.ping_timeout, 12000);
    },

    ping_timeout: function() {
        print("Ping: Timeout - no response");
    },

    ping_result: function(line) {
        print("Ping: Result received");

        print(line);

        // Example:
        // +CPING: 1,8.8.8.8,92,110,114

        var parts = line.split(",");

        if (parts.length >= 5) {
            var result = parseInt(parts[0].split(":")[1]);
            var host = parts[1];
            var min = parseInt(parts[2]);
            var avg = parseInt(parts[3]);
            var max = parseInt(parts[4]);

            if (result == 1) {
                print("Ping OK: " + host);
                print("Min: " + min + " ms");
                print("Avg: " + avg + " ms");
                print("Max: " + max + " ms");
                this.last_ok = Date.now();
            }
            else {
                print("Ping failed");
            }
        }
    },

    gprs: function() {
        print("GPRS: Configure PDP context");

        at.cmd('AT+CGDCONT=1,"IP","internet"',
               at.gprs_1);
    },

    gprs_1: function() {
        print("GPRS: Check network attachment");

        at.cmd("AT+CGATT?", at.gprs_2);
    },

    gprs_2: function(response) {
        print("GPRS: Process attachment status");

        // Expected response:
        // +CGATT: 1
        //
        // 1 = attached
        // 0 = detached

        if (response && response.indexOf("+CGATT: 1") >= 0) {
            print("GPRS: Already attached");
            at.gprs_done();
        }
        else {
            print("GPRS: Not attached, attaching...");
            at.cmd("AT+CGATT=1", at.gprs_3);
        }
    },

    gprs_3: function() {
        print("GPRS: Attach command accepted");

        // Verify attachment
        at.cmd("AT+CGATT?", at.gprs_4);
    },

    gprs_4: function(response) {
        if (response && response.indexOf("+CGATT: 1") >= 0) {
            print("GPRS: Successfully attached");
            at.gprs_done();
        }
        else {
            print("GPRS: Attachment failed");
        }
    },

    gprs_done: function() {
        print("GPRS: Ready");
    },

    sms: function(callback) {
        this.sms_callback = callback;

        print("SMS: Initialize");

        at.cmd("AT+CMGF=1", at.sms_1);
    },

    sms_1: function() {
        print("SMS: Select message storage");

        at.cmd('AT+CPMS="SM","SM","SM"', at.sms_2);
    },

    sms_2: function() {
        print("SMS: List messages");

        at.cmd('AT+CMGL="ALL"', at.sms_3);
    },

    sms_3: function(response) {
        print("SMS: Process message list");

        at.sms_parse(response);

        print("SMS: Listing complete");
    },

    sms_parse: function(response) {
        if (!response)
            return;

        var lines = response.split(/\r?\n/);
        var msg = null;

        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();

            if (line.indexOf("+CMGL:") == 0) {

                // Deliver previous message
                if (msg)
                    this.sms_deliver(msg);

                var p = line.substring(6).split(",");

                msg = {
                    index: parseInt(p[0]),
                    status: p[1].replace(/"/g, ""),
                    sender: p[2].replace(/"/g, ""),
                    date: p[4].replace(/"/g, ""),
                    text: ""
                };
            }
            else if (msg && line != "" &&
                     line != "OK") {

                if (msg.text != "")
                    msg.text += "\n";

                msg.text += line;
            }
        }

        // Deliver last message
        if (msg)
            this.sms_deliver(msg);
    },
    
    from_modem: function(flags, msg) {
        msg = this.sanitize(msg);
        print("js modem: ", flags, this.state, msg);
        
      if (msg.startsWith("RING")) {
        this.on_call();
        return;
      }

      if (msg.startsWith("+CPSI")) {
          this.parse_status(msg);
          return;
      }
        
        
        /* flags: 1 unhandled, 0 all messages */
        if (flags != 1)
            return;


      // +CMTI: "SM",1
      // +CUSD: 1,"KREDIT: 50 Kc, platny do 26.11.2026
      // Volani naplno - neomezene volani v CR na 240..."
      //

      if (msg.startsWith("+CMT:")) {
        this.on_sms();
        return;
      }

      if (msg.startsWith("+CUSD:")) {
          // FIXME: parse ussd
          print("Ussd full: ", msg);
        this.on_ussd(msg.slice(10));
        return;
      }

      if (msg.startsWith("+QLTS:")) {
          this.parse_time(msg);
          return;
      }        

      // FIXME: do state == 2 when expecting just an echo?
        if (this.state == 0) {
            if (msg == this.command) {
                this.state = 1;
                return;
            }
        } else {
            if (msg == "OK" || msg == "ERROR") {
                this.state = 0;
                this.callback(this.data);
                return;
            }
            this.data.push(msg);
        }
    },

    on_call: function() {
        /* Modem does ringtone on its own */
        PhoneScreen.newCall();
    },

    on_sms: function() {
        this.sms_notify();
        PhoneScreen.newSms();
    },

    on_ussd: function(msg) {
        print("Ussd:", msg);
        this.sms_notify();
        PhoneScreen.newUSSD();
    },

    cmd: function(c, cb) {
        if (this.state != 0) {
            print("AT when busy");
            return;
        }

        this.data = [];
        this.callback = cb;
        this.command = c;
        __write_at(0, c);
    },

    read_voltage: function(cb) {
        this.cmd("AT+CBC", function(data) {
            var voltage = null;

            for (var i = 0; i < data.length; i++) {
                var match = data[i].match(/\+CBC:\s*([\d.]+)V/i);
                if (match) {
                    voltage = parseFloat(match[1]);
                    break;
                }
            }

            cb(voltage);
        });
    },

    read_temperature: function(cb) {
        this.cmd("AT+CPMUTEMP", function(data) {
            var temperature = null;

            for (var i = 0; i < data.length; i++) {
                var match = data[i].match(/\+CPMUTEMP:\s*(-?\d+)/i);
                if (match) {
                    temperature = parseInt(match[1], 10);
                    break;
                }
            }

            cb(temperature);
        });
    },

    read_environment: function(cb) {
        this.read_voltage(function(voltage) {
            at.read_temperature(function(temperature) {
                cb({
                    voltage: voltage,
                    temperature: temperature
                });
            });
        });
    },

    print_environment: function() { 
        at.read_environment(function(env) {
            print("Supply voltage:", env.voltage, "V");
            print("Modem temperature:", env.temperature, " C");
        });
    },

    read_sms: function(cb) {
        this.cmd('AT+CMGL="ALL"', function(data) {
            var messages = [];
            var current = null;

            for (var i = 0; i < data.length; i++) {
                var line = data[i];

                var match = line.match(
                    /^\+CMGL:\s*(\d+),"([^"]+)","([^"]*)","([^"]*)","([^"]*)"$/
                );

                if (match) {
                    if (current)
                        messages.push(current);

                    current = {
                        index: parseInt(match[1], 10),
                        status: match[2],
                        number: match[3],
                        name: match[4],
                        date: match[5],
                        body: ""
                    };
                } else if (current && line != "OK" && line != "ERROR") {
                    if (current.body != "")
                        current.body += "\n";

                    current.body += line;
                }
            }

            if (current)
                messages.push(current);

            cb(messages);
        });
    },

    print_sms: function() {
        at.read_sms(function(messages) {
            for (var i = 0; i < messages.length; i++) {
                var sms = messages[i];

                print("SMS index:", sms.index);
                print("Status:", sms.status);
                print("From:", sms.number);
                print("Date:", sms.date);
                print("Message:", sms.body);
            }
        });
    },

    print: function(obj) {
        if (obj instanceof Array) {
            for (var i = 0; i < obj.length; i++)
                print(obj[i]);
        } else {
            print(obj);
        }
    },

    // FIXME: ussd does ok, and then reply comes
    ussd: function(code, cb) {
        this.cmd('AT+CUSD=1,"' + code + '",15', function(data) {
            var result = {
                status: null,
                message: null
            };

            for (var i = 0; i < data.length; i++) {
                var match = data[i].match(/^\+CUSD:\s*(\d+),"([\s\S]*)"(?:,\d+)?$/);

                if (match) {
                    result.status = parseInt(match[1], 10);
                    result.message = match[2];
                    break;
                }
            }

            if (cb)
                cb(result);
        });
    },

    // Does not work with longer names
    play_tone: function (name) {
        at.cmd('AT+CCMXPLAY="'+name+'",0,0', print);
    },

    sms_notify: function () {
        at.play_tone('Ding-01.wav');
    },
};

function __from_modem(flags, msg) {
    /* flags: 1 unhandled, 0 all messages */
    at.from_modem(flags, msg);
}

//at.cmd("AT+CBC", print);
//AT+CPSI -- gives useful status, but already handled by core, so not suitable

// at.ussd("*104*#", at.print);

/*
  Miscellaus hardware access, probably should get nicer abstraction
*/

var hw = {
    // CPU
    cpu: {
        get: function() {
            return __get_hardware(0);
        },
        set: function(mhz) {
            __set_hardware(0, mhz);
        }
    },

    // Battery register map
    battery: {
        valid:            0x100,
        charging:         0x101,
        voltage:          0x102,
        temperature:      0x103,
        current:          0x104,
        percent:          0x105,
        remaining:        0x106,
        design_capacity:  0x107,
        full_capacity:    0x108,
        health:           0x109,
        charging_finished: 0x10a,

        get: function(reg) {
            return __get_hardware(reg);
        }
    }
};

hw.battery.read_all = function() {
    var result = {};

    for (var key in hw.battery) {
        if (typeof hw.battery[key] == "number")
            result[key] = hw.battery.get(hw.battery[key]);
    }

    return result;
};

hw.battery.print_all = function() {
    var result = {};

  print("Battery:")
    for (var key in hw.battery) {
        if (typeof hw.battery[key] == "number")
          print(key, ":", hw.battery.get(hw.battery[key]));
    }

      print();

    return result;
};

//print(hw.battery.print_all()); this prints extra "object object"


/*
 * Application basics / task switcher

   Paper palm
*/

/*
 * Bangle.js 2 - Personal Organizer
 *
 * Compatible style:
 * - ES5 JavaScript
 * - Basic Espruino APIs
 * - No external libraries
 */


//var Storage = require("Storage");
var Storage = 0;

// ==================================================
// HELPERS
// ==================================================

var UI = { /* FIXME */
  width: g.getWidth(),
  height: g.getHeight(),
  W: g.getWidth(),
  H: g.getHeight(),

  b_F1: 0,
  b_up: 1,
  b_F2: 2,
  b_down: 3,
  b_back: 4,
  b_ok: 5,

  clear: function() {
    g.setBgColor(1,1,1);
    g.setColor(0,0,0);
    g.clear();
  },

  header: function(title) {
    g.setFont("Vector",12);
    g.setFontAlign(-1,-1);
    g.drawString(title,5,3);
    g.drawLine(0,19,UI.W,19);
  },

  center: function(text,y,size) {
    g.setFont("Vector",size || 24);
    g.setFontAlign(0,0);
    g.drawString(text,UI.W/2,y);
  },

  footer: function(f1,f2) {
    var s = 12;
    g.setFont("Vector", s);
    g.setFontAlign(0,0);
    g.drawString(f1 || "",UI.W*0.25, UI.H-s);
    g.drawString(f2 || "",UI.W*0.75, UI.H-s);
  },

  pad: function(n) {
    return (n<10?"0":"")+n;
  },

  date: function(d) {
    return d.getFullYear()+"-"+UI.pad(d.getMonth()+1)+"-"+UI.pad(d.getDate());
  },

  clock: function(d) {
    return UI.pad(d.getHours())+":"+UI.pad(d.getMinutes());
  },

  button: function(button) {
    return button;
  }
};

// ==================================================
// APPLICATION
// ==================================================

var App = {
  screen: null,
  appointments: [],
  prev_button: 0,

  open: function(screen) {
    this.screen = screen;
    this.draw();
  },

  draw: function() {
    if (this.screen && this.screen.draw) {
      this.screen.draw();
    }
  },

  key: function(press, val) {
      if (this.screen && this.screen.key) {
                this.screen.key(press, val);
      }
  },

  touch: function(button, xy) {
    if (this.screen && this.screen.touch) {
      this.screen.touch(button, xy);
    }
    
    if (!button) {
        this.prev_button = button;
        return;
    }
    if (this.prev_button)
        return;
        
    var col=xy.x<(UI.W/2)?0:1;
    var row=Math.min(2,Math.floor(xy.y/(UI.H/3)));

    App.v_button(row*2+col);
  },

  v_button: function(button) {
    if (this.screen && this.screen.v_button) {
      this.screen.v_button(button);
    }
  },

    save: function() {
        if (Storage)
            Storage.writeJSON("organizer.data", this.appointments);
  },

    load: function() {
        if (!Storage)
            return [];
        this.appointments = Storage.readJSON("organizer.data",true) || [];
  },

  nextAppointment: function() {
    var now = Date.now();
    var next = null;

    this.appointments.forEach(function(a) {
      var d = new Date(a.date+"T"+a.time).getTime();

      if (d>now && (!next || d<next.date)) {
        next = {data:a,date:d};
      }
    });

    return next ? next.data : null;
  }
};

// ==================================================
// MAIN SCREEN
// ==================================================

var MainScreen = {
  tick: function() { MainScreen.draw(); },
  draw: function() {
    UI.clear();

    var d = new Date();

    UI.header(UI.date(d));
    UI.center(UI.clock(d),48,42);

    g.setFont("Vector",12);
    g.setFontAlign(-1,-1);
    g.drawString("NEXT APPOINTMENT",5,91);

    var a = App.nextAppointment();

    g.setFont("Vector",18);
    if (a) {
      g.drawString(a.title,5,112);
      g.setFont("Vector",12);
      g.drawString(a.date+" "+a.time,5,136);
    } else {
      g.drawString("None",5,115);
    }
  },

  v_button: function(b) {
    App.open(MenuScreen);
  }
};

// ==================================================
// MENU SCREEN
// ==================================================

var MenuScreen = {
  selected: 1,
  num: 7,

  items: [
    {name:"Countdown",screen:null},
    {name:"Stopwatch",screen:null},
    {name:"Appointments",screen:null},
    {name:"Draw",screen:null},
    {name:"Phone",screen:null},
    {name:"Clock",screen:null},
    {name:"Command",screen:null},
    {name:"Demo",screen:null}
  ],

  draw: function() {
    UI.clear();
    UI.header("MAIN MENU");

    var i;
    for (i=0;i<this.items.length;i++) {
      var y=35+i*38;

      if (i===this.selected) {
        g.fillRect(3,y-3,173,y+25);
        g.setColor(1,1,1);
      }

      g.setFont("Vector",22);
      g.setFontAlign(-1,-1);
      g.drawString(this.items[i].name,10,y);
      g.setColor(0,0,0);
    }
  },

  v_button: function(b) {
    if (b===UI.b_back || b===0) {
      App.open(MainScreen);
      return;
    }

    if (b===UI.b_up) {
      this.selected=(this.selected+(this.num-1))%(this.num);
    }

    if (b===UI.b_down) {
      this.selected=(this.selected+1)%this.num;
    }

    if (b===UI.b_ok) {
      if (this.selected===0) App.open(CountdownScreen);
      if (this.selected===1) App.open(StopwatchScreen);
      if (this.selected===2) App.open(AppointmentsScreen);
      if (this.selected===3) App.open(DrawScreen);
      if (this.selected===4) App.open(PhoneScreen);
      if (this.selected===5) App.open(ClockScreen);
      if (this.selected===6) App.open(CommandScreen);
      if (this.selected===7) App.open(DemoScreen);
      return;
    }

    this.draw();
  }
};

// ==================================================
// COUNTDOWN SCREEN
// ==================================================

var CountdownScreen = {
  duration: 300000,
  remaining: 300000,
  end: 0,
  running: false,

  getRemaining: function() {
    if (this.running) {
      return Math.max(0,this.end-Date.now());
    }
    return this.remaining;
  },

  start: function() {
    if (this.running) {
      this.remaining=this.getRemaining();
      this.running=false;
    } else {
      if (this.remaining<=0) {
        this.remaining=this.duration;
      }

      this.end=Date.now()+this.remaining;
      this.running=true;
    }
  },

  reset: function() {
    this.running=false;
    this.remaining=this.duration;
  },

  draw: function() {
    UI.clear();
    UI.header("COUNTDOWN");

    var s=Math.ceil(this.getRemaining()/1000);

    UI.center(UI.pad(Math.floor(s/60))+":"+UI.pad(s%60), 70,38);
    UI.center(this.running?"RUNNING":"PAUSED",112,14);

    UI.footer("RESET","");
  },

  v_button: function(b) {
    if (b===UI.b_back) {
      App.open(MenuScreen);
      return;
    }

    if ((b===UI.b_down) || (b===UI.b_up)) {
      var step = 30000;
      if (b===UI.b_down) { this.duration -= step; }
      if (b===UI.b_up) { this.duration += step; }
      if (!this.running)
        this.remaining = this.duration;
    }

    if (b===UI.b_F1) this.reset();
    if (b===UI.b_ok) this.start();

    this.draw();
  },

  tick: function() {
    if (this.running && this.getRemaining()<=0) {
      this.running=false;
      this.remaining=0;
      Bangle.buzz(500);
      //Bangle.beep(500);
    }

    if (App.screen===this) this.draw();
  }
};

// ==================================================
// STOPWATCH SCREEN
// ==================================================

var StopwatchScreen = {
  elapsed: 0,
  started: 0,
  running: false,

  getElapsed: function() {
    return this.elapsed+
      (this.running ? Date.now()-this.started : 0);
  },

  start: function() {
    if (this.running) {
      this.elapsed=this.getElapsed();
      this.running=false;
    } else {
      this.started=Date.now();
      this.running=true;
    }
  },

  reset: function() {
    this.elapsed=0;
    this.running=false;
  },

  draw: function() {
    UI.clear();
    UI.header("STOPWATCH");

    var s=Math.floor(this.getElapsed()/1000);
    UI.center(UI.pad(Math.floor(s/60))+":"+UI.pad(s%60), 70,38);
    UI.center(this.running?"RUNNING":"PAUSED",112,14);

    UI.footer("RESET","");
  },

  v_button: function(b) {
    if (b===UI.b_back) {
      App.open(MenuScreen);
      return;
    }

    if (b===UI.b_F1) this.reset();
    if (b===UI.b_ok) this.start();

    this.draw();
  },

  tick: function() {
    if (App.screen===this) this.draw();
  }
};

// ==================================================
// COMMAND SCREEN
// ==================================================

var CommandScreen = {
  command: "",
  deleted: [],
  cursor: 0,

  history: [],
  historyIndex: 0,

  output: [],
  scroll: 0,

  // Return command without deleted characters
  getCommand: function() {
    var s = "";
    for (var i = 0; i < this.command.length; i++) {
      if (!this.deleted[i]) s += this.command[i];
    }
    return s;
  },

  // Insert character at cursor
  insert: function(ch) {
    this.command =
      this.command.substring(0, this.cursor) +
      ch +
      this.command.substring(this.cursor);

    this.deleted.splice(this.cursor, 0, false);
    this.cursor++;
  },

  // Strike through previous character
  backspace: function() {
    if (this.cursor > 0) {
      this.deleted[this.cursor - 1] = true;
      this.cursor--;
    }
  },

  // Strike through next character
  deleteForward: function() {
    if (this.cursor < this.command.length) {
      this.deleted[this.cursor] = true;
    }
  },

    key: function(press, v) {
        if (!press)
            return;
        this.x_key(String.fromCharCode(v));
    },

  // Keyboard input
  x_key: function(key) {
    if (typeof key === "string") {
      if (key === "\b") {
        this.backspace();
      } else if (key === "\x7F") {
        this.deleteForward();
      } else if (key === "\n" || key === "\r") {
        this.execute();
        return;
      } else if (key.length === 1) {
        this.insert(key);
      }
    } else {
      switch (key) {
        case 8:
          this.backspace();
          break;
        case 13:
          this.execute();
          return;
        case 37:
          this.cursor = Math.max(0, this.cursor - 1);
          break;
        case 39:
          this.cursor = Math.min(this.command.length, this.cursor + 1);
          break;
        case 38:
          this.navigateHistory(-1);
          break;
        case 40:
          this.navigateHistory(1);
          break;
      }
    }

    this.draw();
  },

    stringWidth: function(s) {
        return 10;
    },

  // Draw screen
  draw: function() {
    var W = g.getWidth();
    var H = g.getHeight();

    g.clear();

    // Header
    g.setColor(0, 0, 0);
    g.setFont("Vector", 16);
    g.drawString("COMMAND", 4, 4);
    g.drawLine(0, 16, W, 16);

    // Output
    var lineHeight = 10;
    var maxLines = Math.floor((H - 48) / lineHeight);

    var start = Math.max(0, this.output.length - maxLines - this.scroll);
    var end = Math.min(this.output.length, start + maxLines);

    for (var i = start; i < end; i++) {
      g.drawString(this.output[i], 4, 20 + (i - start) * lineHeight);
    }

    // Input area
    var y = H - 24;
    g.drawLine(0, y - 3, W, y - 3);

    g.drawString(">", 4, y + 3);

    // Render characters, including deleted ones
    var x = 14;
    var cursorX = x;

    for (var i = 0; i < this.command.length; i++) {
      var ch = this.command[i];
        var cw = this.stringWidth(ch); /* FIXME */

      if (i === this.cursor) cursorX = x;

      g.drawString(ch, x, y + 3);

      if (this.deleted[i]) {
        g.drawLine(
          x,
          y + 7,
          x + Math.max(1, cw - 1),
          y + 7
        );
      }

      x += cw;
    }

    if (this.cursor === this.command.length) {
      cursorX = x;
    }

    // Cursor
    g.drawLine(cursorX, y + 2, cursorX, y + 11);
  },

  // Move through command history
  navigateHistory: function(direction) {
    if (!this.history.length) return;

    this.historyIndex += direction;
    this.historyIndex = Math.max(0, Math.min(this.history.length, this.historyIndex));
    this.command = this.historyIndex === this.history.length ? "" : this.history[this.historyIndex];

    this.deleted = [];

    for (var i = 0; i < this.command.length; i++) {
      this.deleted.push(false);
    }

    this.cursor = this.command.length;
  },

  // Execute command
  execute: function() {
    var cmd = this.getCommand().trim();

    if (!cmd) {
      this.command = "";
      this.deleted = [];
      this.cursor = 0;
      this.draw();
      return;
    }

    this.output.push("> " + cmd);

    this.history.push(cmd);
    this.historyIndex = this.history.length;

    this.command = "";
    this.deleted = [];
    this.cursor = 0;
    this.scroll = 0;

    try {
        var result = "a result";
        if (result !== undefined && result !== null) {
          this.print(result);
        }
    } catch (e) {
      this.print("Error: " + e);
    }

    this.draw();
  },

  // Print output
  print: function(text) {
    var lines = String(text).split("\n");

    for (var i = 0; i < lines.length; i++) {
      this.output.push(lines[i]);
    }
  },

  // Clear output
  clear: function() {
    this.output = [];
    this.scroll = 0;
    this.draw();
  },

  // Touch interaction
  touch: function(x, y) {
    var H = g.getHeight();

    if (y >= H - 24) {
      // Position cursor according to character width
      var target = Math.max(0, x - 14);
      var pos = 0;
      var width = 0;

      while (pos < this.command.length) {
        var cw = this.stringWidth(this.command[pos]);

        if (width + cw / 2 >= target) break;

        width += cw;
        pos++;
      }

      this.cursor = pos;
    } else {
      // Scroll output
      if (y < H / 2) {
        this.scroll = Math.min(
          this.output.length,
          this.scroll + 1
        );
      } else {
        this.scroll = Math.max(0, this.scroll - 1);
      }
    }

    this.draw();
  },

  // Show screen
  show: function() {
    this.draw();
  },

  x_draw: function() {
    UI.clear();
    UI.header("COMMAND LINE");

    UI.center(this.command, 70,38);
    UI.center("hello world",112,14);

    UI.footer("","");
  },

  v_button: function(b) {
    if (b===UI.b_back) {
      App.open(MenuScreen);
      return;
    }

    this.draw();
  },
};

// ==================================================
// DEMO SCREEN
// ==================================================

var DemoScreen = {
  // Configuration
  duration: 60 * 60 * 1000,
  refreshInterval: 10 * 1000,

  minAge: -1,
  maxAge: -1,

  cols: 6,
  rows: 6,

  // Grid geometry
  x: 8,
  y: 28,
  cellW: 28,
  cellH: 20,

  // Runtime state
  cells: [],
  started: false,
  finished: false,
  startTime: 0,
  endTime: 0,

  // Initialize cells
  init: function() {
    this.cells = [];

      this.minAge = 0;
      this.maxAge = this.duration;
      this.refreshInterval = this.duration / 60;

    for (var i = 0; i < this.cols * this.rows; i++) {
      this.cells.push({
        black: Math.random() < 0.95,
        age: this.minAge + Math.random() * (this.maxAge - this.minAge),
        lastFlip: 0,
        stopped: false,
        flips: 0
      });
    }

    this.started = false;
    this.finished = false;
    this.startTime = 0;
    this.endTime = 0;
  },

  // Start test
  start: function() {
    this.init();

    var now = Date.now();

    this.started = true;
    this.startTime = now;
    this.endTime = now + this.duration;

    for (var i = 0; i < this.cells.length; i++) {
      this.cells[i].lastFlip = now;
    }

    this.draw();
  },

  // Draw individual cell
  drawCell: function(i) {
    var col = i % this.cols;
    var row = Math.floor(i / this.cols);

    var x = this.x + col * this.cellW;
    var y = this.y + row * this.cellH;

    var cell = this.cells[i];

    g.setColor(cell.black ? 0 : 1, cell.black ? 0 : 1, cell.black ? 0 : 1);
    g.fillRect(
      x,
      y,
      x + this.cellW,
      y + this.cellH
    );

  },

  // Draw screen
  draw: function() {
    UI.clear();
    UI.header("E-PAPER TEST");

    for (var i = 0; i < this.cells.length; i++) {
        this.drawCell(i);
    }

      {
          var x, y;
          g.setColor(1,1,1);
          for (x = 0; x<this.rows; x++)
              g.fillRect(this.x+x*this.cellW + 10, 0, this.x+x*this.cellW + 15, g.getHeight());
          g.setColor(0,0,0);
          for (y = 0; y<this.cols; y++)
              g.fillRect(0, this.y+y*this.cellH + 8, g.getWidth(), this.y+y*this.cellH + 12);
      }

    var now = Date.now();
    var elapsed = this.started
      ? Math.min(now - this.startTime, this.duration)
      : 0;

    var seconds = Math.floor(elapsed / 1000);
    var status = "READY";

    if (this.started && !this.finished) { status = "RUNNING"; }
    if (this.finished) { status = "INVERTED"; }

    UI.center(status, 158, 10);

    UI.footer("BACK", this.started ? "" : "START");
  },

  // Periodic update
  tick: function() {
    if (App.screen !== this) return;
    if (!this.started || this.finished) return;

      var now = Date.now();

      print("Test percent",  (now - this.startTime) / this.duration);

    // Overall test finished
    if (now >= this.endTime) {
      this.finish();
      return;
    }

    var changed = false;

    for (var i = 0; i < this.cells.length; i++) {
      var cell = this.cells[i];

      if (cell.stopped) continue;

      // Stop refreshing this cell after its individual age
        if (now - this.startTime >= cell.age) {
            cell.black = !cell.black;
        cell.stopped = true;
          changed = true;
          print("Cell", i, "stops");
        continue;
      }

      // Periodically invert cell
      if (now - cell.lastFlip >= this.refreshInterval) {
        cell.black = !cell.black;
        cell.lastFlip = now;
        cell.flips++;
          changed = true;
          print("Cell", i, "flipping");
      }
    }

    if (changed) {
      this.draw();
    }
  },

  // Final simultaneous inversion
  finish: function() {
    for (var i = 0; i < this.cells.length; i++) {
      this.cells[i].black = !this.cells[i].black;
    }

    this.finished = true;
    this.started = false;

    this.draw();

    Bangle.buzz(500);
  },

  // Buttons
  v_button: function(b) {
    if (b === UI.b_back) {
      App.open(MenuScreen);
      return;
    }

    if (b === UI.b_F1) {
      this.start();
      return;
    }

    if (b === UI.b_ok && !this.started) {
      this.start();
      return;
    }

    this.draw();
  },

  // Enter screen
  show: function() {
    this.init();
    this.draw();
  }
};


// ==================================================
// APPOINTMENTS SCREEN
// ==================================================

var AppointmentsScreen = {
  selected: 0,

  draw: function() {
    UI.clear();
    UI.header("APPOINTMENTS");

    g.setFont("Vector",18);
    g.setFontAlign(-1,-1);

    if (this.selected===0) {
      g.drawRect(3,27,173,54);
    }

    g.drawString("Add new",8,30);

    var i;

    for (i=0;i<3;i++) {
      var a=App.appointments[i];
      if (!a) continue;

      var y=59+i*27;

      if (this.selected===i+1) {
        g.fillRect(3,y-3,173,y+21);
        g.setColor(1,1,1);
      }

      g.drawString(a.title,8,y);
      g.setColor(0,0,0);
    }

    UI.footer("","");
  },

  v_button: function(b) {
    if (b===UI.b_back) {
      App.open(MenuScreen);
      return;
    }

    if (b===UI.b_up) {
      this.selected=Math.max(0,this.selected-1);
    }

    if (b===UI.b_down) {
      this.selected=Math.min(
        App.appointments.length,
        this.selected+1
      );
    }

    if (b===UI.b_ok) {
      if (this.selected===0) {
        AppointmentEditScreen.init();
        App.open(AppointmentEditScreen);
        return;
      }

      App.appointments.splice(this.selected-1,1);
      App.save();
      this.selected=0;
    }

    this.draw();
  }
};

// ==================================================
// APPOINTMENT EDIT SCREEN
// ==================================================

var AppointmentEditScreen = {
  title: "Appointment",
  date: null,

  init: function() {
    this.title="Appointment";
    this.date=new Date();
    this.date.setMinutes(0);
    this.field=0;
  },

  draw: function() {
    UI.clear();
    UI.header("NEW APPOINTMENT");

    var labels=["TITLE","DATE","HOUR","MINUTE"];
    var values=[
      this.title,
      UI.date(this.date),
      this.date.getHours(),
      this.date.getMinutes()
    ];

    var i;

    for (i=0;i<4;i++) {
      var y=32+i*29;

      if (this.field===i) {
        g.drawRect(2,y-3,173,y+23);
      }

      g.setFont("Vector",12);
      g.setFontAlign(-1,-1);
      g.drawString(labels[i],6,y);

      g.setFont("Vector",16);
      g.setFontAlign(1,-1);
      g.drawString(values[i],168,y);
    }

    UI.footer("CH+","CH-");
  },

  v_button: function(b) {
    if (b===UI.b_back) {
      App.open(AppointmentsScreen);
      return;
    }

    if (b===UI.b_up) {
      this.field=(this.field+3)%4;
    }

    if (b===UI.b_down) {
      this.field=(this.field+1)%4;
    }

    if (b===UI.b_F1 || b===UI.b_F2) {
      var dir=b===UI.b_F1?1:-1;
      var shift = 3600;

      /* FIXME: 0 -> ignore */
      if (this.field===1) { shift = 3600*24; }
      if (this.field===2) { shift = 3600; }
      if (this.field===3) { shift = 5*60; }
      print("Shift: ", dir*shift);
      this.date = new Date(this.date.getTime() + dir * shift * 1000);
      print("New date: ", this.date);
    }

    if (b===UI.b_ok) {
      if (this.field===3) {
        /* FIXME */
        App.appointments.push({
          title:this.title,
          date:this.date,
          time:UI.pad(this.hour)+":"+UI.pad(this.minute)
        });

        App.save();
        App.open(AppointmentsScreen);
        return;
      }

      this.field++;
    }

    this.draw();
  }
};

/*
 * Example application: time display
 */

var ClockScreen = {
    cols: 3,
    rows: 10,
    lastSlot: -1,

    tick60: function () { ClockScreen.draw(); },
    draw: function () {
        var now = new Date();
        var slot = now.getMinutes() % (ClockScreen.cols*ClockScreen.rows);
        // 29->30 transition is wrong, it goes from all white to all black
        var ink = Math.floor(now.getMinutes() / (ClockScreen.cols*ClockScreen.rows)) % 2;
        var w = g.getWidth();
        var h = g.getHeight();
        var cellW = w / ClockScreen.cols;
        var cellH = h / ClockScreen.rows;
        var i;
        var col;
        var row;
        var x1;
        var y1;
        var x2;
        var y2;
        var time;

        // Redraw only when the minute changes.
        if (slot === ClockScreen.lastSlot) return;
        ClockScreen.lastSlot = slot;

        g.setBgColor(1-ink, 1-ink, 1-ink);
        g.clear();

        for (i = 0; i < 30; i++) {
            col = i % ClockScreen.cols;
            row = Math.floor(i / ClockScreen.cols);

            x1 = Math.floor(col * cellW);
            y1 = Math.floor(row * cellH);
            x2 = Math.floor((col + 1) * cellW) - 1;
            y2 = Math.floor((row + 1) * cellH) - 1;

            if (i < slot) {
                g.setColor(ink, ink, ink);
                g.fillRect(x1, y1, x2, y2);
            }

            if (0) {
                g.setColor(1, 1, 1);
                g.drawRect(x1, y1, x2, y2);
            }

            if (i === slot) {
                time = ("0" + now.getHours()).slice(-2) + ":" +
                    ("0" + now.getMinutes()).slice(-2);

                print("Time", time);

                g.setColor(ink, ink, ink);
                g.setFont("Vector", 22);
                g.setFontAlign(0, 0);
                g.drawString(time, (x1 + x2) / 2, (y1 + y2) / 2);
            }
        }
    }
}

/*
 * Example application: drawing
 
Bangle.js2, give me simple, black & white drawing application. Should
allow brush selection and white/black color select.

*/

var DrawScreen = {
    WIDGETS: 0,
    TOOLBAR: this.WIDGETS+52,
    color: 0,
    brush: 2,
    brushes: [1, 2, 4],
    last: null,

    black: function () {
        g.setColor(0, 0, 0);
    },

    white: function () {
        g.setColor(1, 1, 1);
    },

    toolbar: function () {
        DrawScreen.white();
        g.fillRect(0, DrawScreen.WIDGETS, UI.W, DrawScreen.TOOLBAR);

        DrawScreen.black();
        g.drawLine(0, DrawScreen.TOOLBAR, UI.W, DrawScreen.TOOLBAR);

        g.setFont("Vector", (DrawScreen.TOOLBAR - DrawScreen.WIDGETS) * 0.5);

        var y1 = DrawScreen.WIDGETS + 4;
        var y2 = y1 + 4;
        var y3 = DrawScreen.WIDGETS + DrawScreen.TOOLBAR - 4;

        // Black brush
        g.fillRect(5, y1, 40, y3);
        g.setColor(1, 1, 1);
        g.drawString("B", 19, y2);

        // White brush
        g.setColor(1, 1, 1);
        g.fillRect(48, y1, 83, y3);
        DrawScreen.black();
        g.drawRect(48, y1, 83, y3);
        g.drawString("W", 58, y2);

        // Brush size
        DrawScreen.black();
        g.drawString("S" + DrawScreen.brush, 91, y2);

        // Clear
        g.drawRect(137, y1, 171, y3);
        g.drawString("CLR", 140, y2);
    },

    clearCanvas: function () {
        DrawScreen.white();
        g.fillRect(0, DrawScreen.TOOLBAR+1, UI.W - 1, UI.H - 1);
    },

    drawPoint: function (x, y, px, py) {
        g.setColor(DrawScreen.color, DrawScreen.color, DrawScreen.color);
        //g.setLineWidth(brushes[brush - 1]);

        if (px !== undefined) {
            g.drawLine(px, py, x, y);
        } else {
            g.fillCircle(x, y, DrawScreen.brushes[DrawScreen.brush - 1]);
        }
    },

    draw: function () {
        DrawScreen.toolbar();
    },

    touch: function(button, e) {
        if (!button) {
            ink.now();
            DrawScreen.last = null;
            return;
        }
        if (e.y < DrawScreen.WIDGETS || e.y > DrawScreen.TOOLBAR) {
            DrawScreen.drag(e);
            return;
        }

        if (e.x < 46) {
            print("Draw");
            DrawScreen.color = 0;
        } else if (e.x < 87) {
            print("Erase");
            DrawScreen.color = 1;
        } else if (e.x < 134) {
            DrawScreen.brush++;
            if (DrawScreen.brush > 3) DrawScreen.brush = 1;
            print("Brush", DrawScreen.brush);
        } else {
            print("Clear");
            DrawScreen.clearCanvas();
        }

        DrawScreen.last = null;
        DrawScreen.draw();
    },

    drag: function(e) {
        if (e.b) {
            if (e.y > DrawScreen.TOOLBAR) {
                var y = e.y;
                var x = e.x;

                DrawScreen.drawPoint(x, y,
                          DrawScreen.last ? DrawScreen.last.x : undefined,
                          DrawScreen.last ? DrawScreen.last.y : undefined);

                DrawScreen.last = {x:x, y:y};
            } else touch(e);
        }
    }
};

/*
 * Real application: phone monitor
 */

// Draw an envelope at (x, y), scaled to `size`.
// Pass true for `ussd` to add a # badge.
function drawEnvelope(x, y, size, ussd) {
    var w = size;
    var h = Math.round(size * 0.68);
    var mid = Math.round(w / 2);
    var flapY = Math.round(h * 0.48);

    // Envelope outline
    g.drawRect(x, y, x + w, y + h);

    // Top flap: the two lines meet at its tip
    g.drawLine(x, y, x + mid, y + flapY);
    g.drawLine(x + w, y, x + mid, y + flapY);

    if (0) {
        // Lower folds stop short of the flap tip
        var gap = Math.max(2, Math.round(w * 0.12));
        g.drawLine(x, y + h, x + mid - gap, y + flapY + gap);
        g.drawLine(x + w, y + h, x + mid + gap, y + flapY + gap);
    }

    if (ussd) {
        // # badge at the lower-right
        var bx = x + w - Math.round(size * 0.16);
        var by = y + h - Math.round(size * 0.16);
        var r = Math.max(5, Math.round(size * 0.22));

        g.fillCircle(bx, by, r);
        ink.setBgColor();
        g.drawLine(bx - 2, by - 3, bx - 1, by + 3);
        g.drawLine(bx + 2, by - 3, bx + 3, by + 3);
        g.drawLine(bx - 4, by - 1, bx + 4, by - 1);
        g.drawLine(bx - 4, by + 2, bx + 4, by + 2);
        ink.setBgColor();
    }
}

function drawHandset(x, y, size) {
    var s = size / 24;
    function p(v) { return Math.round(v * s); }

    // Receiver silhouette, traced around its outside and back along its inside
    var points = [
        [5, 3], [3, 4], [2, 7], [3, 11],
        [6, 15], [10, 19], [14, 21], [18, 22],
        [21, 20], [22, 18], [19, 14], [16, 15],
        [14, 17], [11, 16], [8, 13], [7, 10],
        [9, 8], [8, 5]
    ];

    var polygon = [];
    for (var i = 0; i < points.length; i++) {
        polygon.push(x + p(points[i][0]), y + p(points[i][1]));
    }

    g.fillPoly(polygon);
}

function drawWatch(x, y, width, now, signalLevel, battery) {
    var hour = now.getHours();
    var minute = now.getMinutes();

    var height = width;
    var circleSize = width / 20;

    var left = x - width / 2;
    var right = x + width / 2;
    var top = y - height / 2;
    var bottom = y + height / 2;

    ink.setColor();

    // Hour
    g.setFont("Vector", height * 0.70);
    g.setFontAlign(0, 0);
    g.drawString(hour.toString(), x, y);

    // Minute indicator square
    var mx1 = left;
    var mx2 = right;
    var my1 = top;
    var my2 = bottom;

    // Draw minute progress clockwise
    // Starts at the center of the top edge
    function drawMinutes(x1, y1, x2, y2, minute) {
        var width = x2 - x1;
        var height = y2 - y1;

        var perimeter = 2 * (width + height);
        var length = (minute / 60) * perimeter;

        var cx = (x1 + x2) / 2;

        // At zero minutes: just a dot
        if (minute === 0) {
            g.fillCircle(cx, y1, circleSize);
            return;
        }

        // Clockwise path starting at top center
        var segments = [
            [cx, y1, x2, y1],
            [x2, y1, x2, y2],
            [x2, y2, x1, y2],
            [x1, y2, x1, y1],
            [x1, y1, cx, y1]
        ];

        var lengths = [
            width / 2,
            height,
            width,
            height,
            width / 2
        ];

        for (var i = 0; i < segments.length; i++) {
            var s = segments[i];
            var segmentLength = lengths[i];

            if (length <= 0)
                break;

            var len = length / segmentLength;
            var fraction = Math.min(1, len);
            var lx = s[0] + (s[2] - s[0]) * fraction;
            var ly = s[1] + (s[3] - s[1]) * fraction;

            g.drawLine(
                s[0],
                s[1],
                lx,
                ly
            );
            if (len <= 1) {
                g.fillCircle(lx, ly, circleSize);
            }

            length -= segmentLength;
        }
    }

    // Vertical indicator
    function drawIndicator(x, level) {
        var top = y - height / 2;
        var bottom = y + height / 2;

        var y = bottom - (level / 100) * (bottom - top);

        g.drawLine(x, top, x, bottom);
        g.fillCircle(x, y, circleSize);
    }

    drawMinutes(mx1, my1, mx2, my2, minute);

    if (0) {
    // Signal indicator
    drawIndicator(
        left - 12,
        signalLevel
    );

    // Battery indicator
    drawIndicator(
        right + 12,
        battery
    );
    }

    print("Drawwatch: all ok");
}

var PhoneScreen = {
    // Configuration
    // In reality, +30 pixels horizontally, +15 vertically

    battery: 0,
    signal: -100,
    timer: undefined,

    block: 0,
    numx: 3,
    numy: 4,

    last_hour: -1,

    base_x: 0,
    base_y: 0,
    size: 0,

    move: function() {
        this.height = this.width;
        this.fontSize = this.height * 0.70;
        this.circleSize = this.width / 20;
    },

    jump_to: function() {
        var x = this.block % this.numx;
        var y = Math.floor(this.block / this.numx);

        var w = (g.getWidth() / this.numx);
        this.base_x = x*w;
        this.base_y = y*w;
        this.size = w;
        this.width = w - 30;
        this.x = (x+0.5)*w;
        this.y = (y+0.5)*w;
        this.move();
    },

    cls: function() {
                this.block = 0;
                ink.cls();
                this.jump_to();
    },

    jump: function(sx, sy) {
        while (1) {
            if (this.block + 1 >= this.numx*this.numy) {
                this.cls();
                return;
            }
            this.block += 1;

            x = this.block % this.numx;
            y = Math.floor(this.block / this.numx);
            print("Thinking about", x, y, this.block); 
            if (x + sx > this.numx)
                continue;
            if (y + sy > this.numy) {
                this.block = 999;
                continue;
            }

            this.jump_to();
            return;
        }
    },

    newSms: function() {
        this.jump(1, 1);
        drawEnvelope(this.base_x, this.base_y, this.size, false);
        this.jump(1, 1);
    },

    newUSSD: function() {
        this.jump(1, 1);
        drawEnvelope(this.base_x, this.base_y, this.size, true);
        this.jump(1, 1);
    },
    
    newCall: function() {
        this.jump(1, 1);
        drawHandset(this.base_x, this.base_y, this.size);
        this.jump(1, 1);
    },

    newMsg: function(msg) {
        this.jump(1, 1);
        g.setFont("Vector", 14);
        g.setFontAlign(-1, -1);
        g.drawString(msg, this.base_x, this.base_y);
        this.jump(1, 1);
    },

    init: function() {},
    
    init_periodic: function() {
        var self = this;

        this.timer = setInterval(function() {
            self.battery = E.getBattery();
            self.signal = -50;
            self.draw();
        }, 60000);
    },

    tick60: function() {
        var now = new Date();
        var hour = now.getHours();
        var minute = now.getMinutes();

        if (hour != this.last_hour) {
            this.jump(1,1);
        }
        this.last_hour = hour;

        drawWatch(this.x, this.y, this.width, now, this.signalLevel(), this.battery);
    },

    draw: function() {
        this.cls();
        this.tick60();
    },

    // Convert RSSI to percentage
    signalLevel: function() {
        var level = (this.signal + 100) * 100 / 60;
        return Math.max(0, Math.min(100, level));
    },

    stop: function() {
        if (this.timer)
            clearInterval(this.timer);
    }
};

/*
 * Test / debugging stuff
 */

var t = {
    sleep: function(test) {
        print("bat voltage", __get_hardware(0x102));
        print("bat current", __get_hardware(0x104));
        print("bat percent", __get_hardware(0x105));
        print("remaining capacity", __get_hardware(0x106));
        __enter_sleep(5000, test);
        cur =	__get_hardware(0x104);
        print("Woke up");
        print("bat current", __get_hardware(0x104));
        print("bat percent", __get_hardware(0x105));
        print("remaining capacity", __get_hardware(0x106));
        PhoneScreen.newMsg("" + cur);
        print("bat current", __get_hardware(0x104));
        print("bat current", cur);
        print("...test was", test);
    }
};


// ==================================================
// INITIALIZATION / EVENT ROUTING
// ==================================================

function paper_init() {
  App.load();

  Bangle.loadWidgets();
  Bangle.drawWidgets();

  var prev_button = 0;
  Bangle.on("touch",function(button,xy) {
    App.touch(button, xy);  
  });

  setInterval(function() {
      if (App.screen && App.screen.tick) {
          App.screen.tick();
      }
      if (App.screen && App.screen.tick60) {
          App.screen.tick60();
      }
      //ink.now();
  },1000);

  App.open(DrawScreen);
}

paper_init();

g.reset();

/*
 * Startup
 */

function at_periodic() {
    print("at periodic");
    at.periodic();
    PhoneScreen.draw(); // FIXME: We want to do it periodically, and we want it after modem cycle ends
}

/* Phone stuff */
if (0) {
    PhoneScreen.init();
    at_periodic();
    //var at_timer = setInterval(at_periodic, at.period);
}

// FIXME: There really should be ^@ at end of file, but that interferes with git
 
