import os
import io
import json
import struct
import zlib
from collections import defaultdict
from PIL import Image

SWF_PATH = r'd:\BaiduNetdiskDownload\狂扁小朋友\狂扁小朋友.swf'
OUT_DIR = r'd:\BaiduNetdiskDownload\狂扁小朋友\web-game\assets'
IMG_DIR = os.path.join(OUT_DIR, 'images')
AUDIO_DIR = os.path.join(OUT_DIR, 'audio')

os.makedirs(IMG_DIR, exist_ok=True)
os.makedirs(AUDIO_DIR, exist_ok=True)

class BitReader:
    def __init__(self, data, pos=0):
        self.data = data
        self.bitpos = pos * 8

    def read_ub(self, n):
        if n == 0:
            return 0
        val = 0
        data = self.data
        bp = self.bitpos
        for _ in range(n):
            val = (val << 1) | ((data[bp >> 3] >> (7 - (bp & 7))) & 1)
            bp += 1
        self.bitpos = bp
        return val

    def read_sb(self, n):
        if n == 0:
            return 0
        v = self.read_ub(n)
        if v & (1 << (n - 1)):
            v -= (1 << n)
        return v

    def align(self):
        if self.bitpos & 7:
            self.bitpos = (self.bitpos + 7) & ~7

    def byte_pos(self):
        self.align()
        return self.bitpos >> 3

    def set_byte_pos(self, pos):
        self.bitpos = pos * 8

    def read_u8(self):
        p = self.byte_pos()
        self.bitpos = (p + 1) * 8
        return self.data[p]

    def read_u16(self):
        p = self.byte_pos()
        self.bitpos = (p + 2) * 8
        return struct.unpack_from('<H', self.data, p)[0]

    def read_s16(self):
        p = self.byte_pos()
        self.bitpos = (p + 2) * 8
        return struct.unpack_from('<h', self.data, p)[0]

    def read_u32(self):
        p = self.byte_pos()
        self.bitpos = (p + 4) * 8
        return struct.unpack_from('<I', self.data, p)[0]

    def read_string(self):
        p = self.byte_pos()
        end = self.data.index(0, p)
        s = self.data[p:end].decode('latin1')
        self.bitpos = (end + 1) * 8
        return s

    def read_rect(self):
        nb = self.read_ub(5)
        xmin = self.read_sb(nb) / 20.0
        xmax = self.read_sb(nb) / 20.0
        ymin = self.read_sb(nb) / 20.0
        ymax = self.read_sb(nb) / 20.0
        self.align()
        return [round(xmin, 2), round(ymin, 2), round(xmax, 2), round(ymax, 2)]

    def read_matrix(self):
        sx = sy = 1.0
        r0 = r1 = 0.0
        if self.read_ub(1):
            nb = self.read_ub(5)
            sx = self.read_sb(nb) / 65536.0
            sy = self.read_sb(nb) / 65536.0
        if self.read_ub(1):
            nb = self.read_ub(5)
            r0 = self.read_sb(nb) / 65536.0
            r1 = self.read_sb(nb) / 65536.0
        nb = self.read_ub(5)
        tx = self.read_sb(nb) / 20.0
        ty = self.read_sb(nb) / 20.0
        self.align()
        return [round(sx, 5), round(r0, 5), round(r1, 5), round(sy, 5), round(tx, 2), round(ty, 2)]

    def read_cxform(self, has_alpha=True):
        has_add = self.read_ub(1)
        has_mul = self.read_ub(1)
        nb = self.read_ub(4)
        rm = gm = bm = am = 1.0
        ra = ga = ba = aa = 0
        if has_mul:
            rm = self.read_sb(nb) / 256.0
            gm = self.read_sb(nb) / 256.0
            bm = self.read_sb(nb) / 256.0
            if has_alpha:
                am = self.read_sb(nb) / 256.0
        if has_add:
            ra = self.read_sb(nb)
            ga = self.read_sb(nb)
            ba = self.read_sb(nb)
            if has_alpha:
                aa = self.read_sb(nb)
        self.align()
        return [round(rm, 4), round(gm, 4), round(bm, 4), round(am, 4), ra, ga, ba, aa]

def iter_tags(buf, start=0):
    pos = start
    n = len(buf)
    while pos < n:
        th = struct.unpack_from('<H', buf, pos)[0]
        pos += 2
        tag_type = th >> 6
        tag_len = th & 0x3F
        if tag_len == 0x3F:
            tag_len = struct.unpack_from('<I', buf, pos)[0]
            pos += 4
        payload = buf[pos:pos + tag_len]
        pos += tag_len
        yield tag_type, payload
        if tag_type == 0:
            break

def read_color(br, has_alpha):
    r = br.read_u8()
    g = br.read_u8()
    b = br.read_u8()
    a = br.read_u8() if has_alpha else 255
    return [r, g, b, round(a / 255.0, 4)]

def read_fill_styles(br, shape_ver):
    has_alpha = shape_ver >= 3
    cnt = br.read_u8()
    if cnt == 0xFF and shape_ver >= 2:
        cnt = br.read_u16()
    styles = []
    for _ in range(cnt):
        ftype = br.read_u8()
        if ftype == 0x00:
            col = read_color(br, has_alpha)
            styles.append({'t': 'solid', 'c': col})
        elif ftype in (0x10, 0x12):
            mat = br.read_matrix()
            gflag = br.read_u8()
            num_stops = gflag & 0x0F
            stops = []
            for _ in range(num_stops):
                ratio = br.read_u8() / 255.0
                col = read_color(br, has_alpha)
                stops.append([round(ratio, 4), col])
            styles.append({
                't': 'linear' if ftype == 0x10 else 'radial',
                'm': mat,
                's': stops
            })
        elif ftype in (0x40, 0x41, 0x42, 0x43):
            bmp_id = br.read_u16()
            mat = br.read_matrix()
            styles.append({
                't': 'bitmap',
                'id': bmp_id,
                'm': mat,
                'rep': ftype in (0x40, 0x42)
            })
        else:
            raise ValueError(f'Unknown fill style type: 0x{ftype:02X}')
    return styles

def read_line_styles(br, shape_ver):
    has_alpha = shape_ver >= 3
    cnt = br.read_u8()
    if cnt == 0xFF and shape_ver >= 2:
        cnt = br.read_u16()
    styles = []
    for _ in range(cnt):
        w = br.read_u16() / 20.0
        col = read_color(br, has_alpha)
        styles.append({'w': round(max(w, 0.5), 2), 'c': col})
    return styles

def build_closed_paths(edges):
    """Connect directed edges (x0,y0,cx,cy,x1,y1) into closed/continuous subpaths."""
    # Group by start point
    by_start = defaultdict(list)
    for idx, e in enumerate(edges):
        by_start[(e[0], e[1])].append(idx)
    used = [False] * len(edges)
    paths = []
    for i in range(len(edges)):
        if used[i]:
            continue
        used[i] = True
        e = edges[i]
        chain = [e]
        start_pt = (e[0], e[1])
        cur_pt = (e[4], e[5])
        while cur_pt != start_pt:
            cands = by_start.get(cur_pt)
            nxt = -1
            if cands:
                for ci in cands:
                    if not used[ci]:
                        nxt = ci
                        break
            if nxt == -1:
                break
            used[nxt] = True
            ne = edges[nxt]
            chain.append(ne)
            cur_pt = (ne[4], ne[5])
        # Encode chain compactly: [x0, y0, ...segments]
        # Straight segment: [0, x1, y1], Quad segment: [1, cx, cy, x1, y1]
        cmds = [round(chain[0][0] / 20.0, 2), round(chain[0][1] / 20.0, 2)]
        for seg in chain:
            if seg[2] is None:
                cmds.append([0, round(seg[4] / 20.0, 2), round(seg[5] / 20.0, 2)])
            else:
                cmds.append([1, round(seg[2] / 20.0, 2), round(seg[3] / 20.0, 2),
                             round(seg[4] / 20.0, 2), round(seg[5] / 20.0, 2)])
        paths.append(cmds)
    return paths

def build_stroke_paths(edges):
    """Chain consecutive stroke edges to minimize moveTo calls."""
    paths = []
    cur = None
    last_pt = None
    for e in edges:
        sp = (e[0], e[1])
        ep = (e[4], e[5])
        if cur is None or sp != last_pt:
            if cur is not None:
                paths.append(cur)
            cur = [round(e[0] / 20.0, 2), round(e[1] / 20.0, 2)]
        if e[2] is None:
            cur.append([0, round(e[4] / 20.0, 2), round(e[5] / 20.0, 2)])
        else:
            cur.append([1, round(e[2] / 20.0, 2), round(e[3] / 20.0, 2),
                        round(e[4] / 20.0, 2), round(e[5] / 20.0, 2)])
        last_pt = ep
    if cur is not None:
        paths.append(cur)
    return paths

def parse_shape(payload, shape_ver):
    br = BitReader(payload)
    cid = br.read_u16()
    bounds = br.read_rect()
    fill_styles = read_fill_styles(br, shape_ver)
    line_styles = read_line_styles(br, shape_ver)
    num_fill_bits = br.read_ub(4)
    num_line_bits = br.read_ub(4)

    x = 0
    y = 0
    fs0 = 0
    fs1 = 0
    ls = 0

    groups = []
    fill_edges = defaultdict(list)
    line_edges = defaultdict(list)

    def flush_group():
        nonlocal fill_edges, line_edges
        if not fill_edges and not line_edges:
            return
        g_fills = []
        for fidx in sorted(fill_edges.keys()):
            if 1 <= fidx <= len(fill_styles):
                g_fills.append({
                    's': fill_styles[fidx - 1],
                    'p': build_closed_paths(fill_edges[fidx])
                })
        g_lines = []
        for lidx in sorted(line_edges.keys()):
            if 1 <= lidx <= len(line_styles):
                g_lines.append({
                    's': line_styles[lidx - 1],
                    'p': build_stroke_paths(line_edges[lidx])
                })
        if g_fills or g_lines:
            groups.append({'f': g_fills, 'l': g_lines})
        fill_edges = defaultdict(list)
        line_edges = defaultdict(list)

    while True:
        type_flag = br.read_ub(1)
        if type_flag == 0:
            state_new_styles = br.read_ub(1)
            state_line_style = br.read_ub(1)
            state_fill_style1 = br.read_ub(1)
            state_fill_style0 = br.read_ub(1)
            state_move_to = br.read_ub(1)
            if not (state_new_styles or state_line_style or state_fill_style1 or state_fill_style0 or state_move_to):
                break
            if state_move_to:
                mb = br.read_ub(5)
                x = br.read_sb(mb)
                y = br.read_sb(mb)
            if state_fill_style0:
                fs0 = br.read_ub(num_fill_bits)
            if state_fill_style1:
                fs1 = br.read_ub(num_fill_bits)
            if state_line_style:
                ls = br.read_ub(num_line_bits)
            if state_new_styles:
                flush_group()
                br.align()
                fill_styles = read_fill_styles(br, shape_ver)
                line_styles = read_line_styles(br, shape_ver)
                num_fill_bits = br.read_ub(4)
                num_line_bits = br.read_ub(4)
        else:
            straight_flag = br.read_ub(1)
            nbits = br.read_ub(4) + 2
            x0, y0 = x, y
            if straight_flag:
                general = br.read_ub(1)
                if general:
                    dx = br.read_sb(nbits)
                    dy = br.read_sb(nbits)
                else:
                    vert = br.read_ub(1)
                    if vert:
                        dx = 0
                        dy = br.read_sb(nbits)
                    else:
                        dx = br.read_sb(nbits)
                        dy = 0
                x += dx
                y += dy
                cx, cy = None, None
            else:
                cdx = br.read_sb(nbits)
                cdy = br.read_sb(nbits)
                adx = br.read_sb(nbits)
                ady = br.read_sb(nbits)
                cx = x + cdx
                cy = y + cdy
                x = cx + adx
                y = cy + ady

            if fs1 > 0:
                fill_edges[fs1].append((x0, y0, cx, cy, x, y))
            if fs0 > 0:
                fill_edges[fs0].append((x, y, cx, cy, x0, y0))
            if ls > 0:
                line_edges[ls].append((x0, y0, cx, cy, x, y))

    flush_group()
    return cid, {'b': bounds, 'g': groups}

def parse_morph_shape_start(payload):
    """Extract start state of DefineMorphShape (Tag 46) as a regular shape."""
    br = BitReader(payload)
    cid = br.read_u16()
    bounds = br.read_rect()
    _end_bounds = br.read_rect()
    _offset = br.read_u32()

    # MorphFillStyles
    fcnt = br.read_u8()
    if fcnt == 0xFF:
        fcnt = br.read_u16()
    fill_styles = []
    for _ in range(fcnt):
        ftype = br.read_u8()
        if ftype == 0x00:
            c1 = read_color(br, True)
            _c2 = read_color(br, True)
            fill_styles.append({'t': 'solid', 'c': c1})
        elif ftype in (0x10, 0x12):
            m1 = br.read_matrix()
            _m2 = br.read_matrix()
            num_stops = br.read_u8()
            stops = []
            for _ in range(num_stops):
                r1 = br.read_u8() / 255.0
                c1 = read_color(br, True)
                _r2 = br.read_u8()
                _c2 = read_color(br, True)
                stops.append([round(r1, 4), c1])
            fill_styles.append({'t': 'linear' if ftype == 0x10 else 'radial', 'm': m1, 's': stops})
        elif ftype in (0x40, 0x41, 0x42, 0x43):
            bmp_id = br.read_u16()
            m1 = br.read_matrix()
            _m2 = br.read_matrix()
            fill_styles.append({'t': 'bitmap', 'id': bmp_id, 'm': m1, 'rep': ftype in (0x40, 0x42)})

    # MorphLineStyles
    lcnt = br.read_u8()
    if lcnt == 0xFF:
        lcnt = br.read_u16()
    line_styles = []
    for _ in range(lcnt):
        w1 = br.read_u16() / 20.0
        _w2 = br.read_u16()
        c1 = read_color(br, True)
        _c2 = read_color(br, True)
        line_styles.append({'w': round(max(w1, 0.5), 2), 'c': c1})

    # StartEdges
    num_fill_bits = br.read_ub(4)
    num_line_bits = br.read_ub(4)
    x = y = fs0 = fs1 = ls = 0
    fill_edges = defaultdict(list)
    line_edges = defaultdict(list)
    while True:
        type_flag = br.read_ub(1)
        if type_flag == 0:
            state_new_styles = br.read_ub(1)
            state_line_style = br.read_ub(1)
            state_fill_style1 = br.read_ub(1)
            state_fill_style0 = br.read_ub(1)
            state_move_to = br.read_ub(1)
            if not (state_new_styles or state_line_style or state_fill_style1 or state_fill_style0 or state_move_to):
                break
            if state_move_to:
                mb = br.read_ub(5)
                x = br.read_sb(mb)
                y = br.read_sb(mb)
            if state_fill_style0:
                fs0 = br.read_ub(num_fill_bits)
            if state_fill_style1:
                fs1 = br.read_ub(num_fill_bits)
            if state_line_style:
                ls = br.read_ub(num_line_bits)
        else:
            straight_flag = br.read_ub(1)
            nbits = br.read_ub(4) + 2
            x0, y0 = x, y
            if straight_flag:
                general = br.read_ub(1)
                if general:
                    dx = br.read_sb(nbits); dy = br.read_sb(nbits)
                else:
                    vert = br.read_ub(1)
                    if vert: dx = 0; dy = br.read_sb(nbits)
                    else: dx = br.read_sb(nbits); dy = 0
                x += dx; y += dy; cx = cy = None
            else:
                cdx = br.read_sb(nbits); cdy = br.read_sb(nbits)
                adx = br.read_sb(nbits); ady = br.read_sb(nbits)
                cx = x + cdx; cy = y + cdy
                x = cx + adx; y = cy + ady
            if fs1 > 0: fill_edges[fs1].append((x0, y0, cx, cy, x, y))
            if fs0 > 0: fill_edges[fs0].append((x, y, cx, cy, x0, y0))
            if ls > 0: line_edges[ls].append((x0, y0, cx, cy, x, y))

    g_fills = [{'s': fill_styles[f - 1], 'p': build_closed_paths(fill_edges[f])}
               for f in sorted(fill_edges) if 1 <= f <= len(fill_styles)]
    g_lines = [{'s': line_styles[l - 1], 'p': build_stroke_paths(line_edges[l])}
               for l in sorted(line_edges) if 1 <= l <= len(line_styles)]
    return cid, {'b': bounds, 'g': [{'f': g_fills, 'l': g_lines}]}

def extract_bitmap(tag_type, payload):
    cid = struct.unpack_from('<H', payload, 0)[0]
    if tag_type == 21: # DefineBitsJPEG2
        jdata = payload[2:]
        if jdata[:4] == b'\xff\xd9\xff\xd8':
            jdata = jdata[4:]
        img = Image.open(io.BytesIO(jdata)).convert('RGBA')
        fname = f'bmp_{cid}.png'
        img.save(os.path.join(IMG_DIR, fname), optimize=True)
        return cid, fname, img.width, img.height
    elif tag_type == 35: # DefineBitsJPEG3
        alpha_off = struct.unpack_from('<I', payload, 2)[0]
        jdata = payload[6:6 + alpha_off]
        if jdata[:4] == b'\xff\xd9\xff\xd8':
            jdata = jdata[4:]
        alpha_raw = zlib.decompress(payload[6 + alpha_off:])
        img = Image.open(io.BytesIO(jdata)).convert('RGB')
        a_img = Image.frombytes('L', (img.width, img.height), alpha_raw)
        img.putalpha(a_img)
        fname = f'bmp_{cid}.png'
        img.save(os.path.join(IMG_DIR, fname), optimize=True)
        return cid, fname, img.width, img.height
    elif tag_type in (20, 36): # DefineBitsLossless / Lossless2
        has_alpha = (tag_type == 36)
        fmt = payload[2]
        w, h = struct.unpack_from('<HH', payload, 3)
        pos = 7
        if fmt == 3:
            color_table_size = payload[pos] + 1
            pos += 1
            raw = zlib.decompress(payload[pos:])
            bpp = 4 if has_alpha else 3
            palette = []
            for i in range(color_table_size):
                base = i * bpp
                r, g, b = raw[base], raw[base + 1], raw[base + 2]
                a = raw[base + 3] if has_alpha else 255
                if has_alpha and 0 < a < 255:
                    r = min(255, int(r * 255 / a))
                    g = min(255, int(g * 255 / a))
                    b = min(255, int(b * 255 / a))
                palette.append((r, g, b, a))
            idx_off = color_table_size * bpp
            row_stride = (w + 3) & ~3
            pixels = bytearray(w * h * 4)
            p_out = 0
            for yy in range(h):
                row_start = idx_off + yy * row_stride
                for xx in range(w):
                    c = palette[raw[row_start + xx]]
                    pixels[p_out:p_out + 4] = bytes(c)
                    p_out += 4
            img = Image.frombytes('RGBA', (w, h), bytes(pixels))
        elif fmt == 5:
            raw = zlib.decompress(payload[pos:])
            pixels = bytearray(w * h * 4)
            p_in = 0
            p_out = 0
            for _ in range(w * h):
                a = raw[p_in] if has_alpha else 255
                r = raw[p_in + 1]
                g = raw[p_in + 2]
                b = raw[p_in + 3]
                if has_alpha and 0 < a < 255:
                    r = min(255, int(r * 255 / a))
                    g = min(255, int(g * 255 / a))
                    b = min(255, int(b * 255 / a))
                pixels[p_out] = r
                pixels[p_out + 1] = g
                pixels[p_out + 2] = b
                pixels[p_out + 3] = a
                p_in += 4
                p_out += 4
            img = Image.frombytes('RGBA', (w, h), bytes(pixels))
        else:
            raise ValueError(f'Unsupported lossless bitmap format {fmt}')
        fname = f'bmp_{cid}.png'
        img.save(os.path.join(IMG_DIR, fname), optimize=True)
        return cid, fname, w, h

def extract_sound(payload, export_map):
    cid = struct.unpack_from('<H', payload, 0)[0]
    flags = payload[2]
    fmt = flags >> 4
    rate_idx = (flags >> 2) & 3
    is_16bit = (flags >> 1) & 1
    is_stereo = flags & 1
    rates = [5512, 11025, 22050, 44100]
    sample_rate = rates[rate_idx]
    sdata = payload[7:]
    safe_name = export_map.get(cid, f'sound_{cid}')
    safe_name = ''.join(c if c.isalnum() or c in ('_', '-') else '_' for c in safe_name)
    if fmt == 2: # MP3
        mp3_data = sdata[2:] # skip 2-byte SeekSamples
        fname = f'{cid}_{safe_name}.mp3'
        with open(os.path.join(AUDIO_DIR, fname), 'wb') as f:
            f.write(mp3_data)
        return cid, fname
    elif fmt == 3 or fmt == 0: # Uncompressed PCM
        channels = 2 if is_stereo else 1
        bps = 16 if is_16bit else 8
        byte_rate = sample_rate * channels * (bps // 8)
        block_align = channels * (bps // 8)
        data_size = len(sdata)
        wav_hdr = struct.pack('<4sI4s4sIHHIIHH4sI',
            b'RIFF', 36 + data_size, b'WAVE',
            b'fmt ', 16, 1, channels, sample_rate, byte_rate, block_align, bps,
            b'data', data_size)
        fname = f'{cid}_{safe_name}.wav'
        with open(os.path.join(AUDIO_DIR, fname), 'wb') as f:
            f.write(wav_hdr + sdata)
        return cid, fname
    return cid, None

def parse_place2_op(payload):
    br = BitReader(payload)
    flags = br.read_u8()
    depth = br.read_u16()
    op = {'t': 'p', 'd': depth}
    if flags & 0x01:
        op['mv'] = 1
    if flags & 0x02:
        op['id'] = br.read_u16()
    if flags & 0x04:
        op['m'] = br.read_matrix()
    if flags & 0x08:
        op['c'] = br.read_cxform(True)
    if flags & 0x10:
        op['r'] = br.read_u16()
    if flags & 0x20:
        op['n'] = br.read_string()
    if flags & 0x40:
        op['cd'] = br.read_u16()
    return op

def has_action_stop(buf):
    """Scan AVM1 DoAction bytecode for top-level ActionStop (0x07)."""
    pos = 0
    n = len(buf)
    while pos < n:
        op = buf[pos]
        pos += 1
        if op == 0x00:
            break
        if op == 0x07:
            return True
        if op >= 0x80:
            if pos + 2 > n:
                break
            length = struct.unpack_from('<H', buf, pos)[0]
            pos += 2 + length
            if op == 0x9B:
                # DefineFunction: skip function body bytes too
                # codesize is last 2 bytes of payload
                if length >= 2:
                    codesize = struct.unpack_from('<H', buf, pos - 2)[0]
                    pos += codesize
    return False

def parse_sprite(payload):
    cid = struct.unpack_from('<H', payload, 0)[0]
    fcnt = struct.unpack_from('<H', payload, 2)[0]
    frames = []
    cur_ops = []
    labels = {}
    stops = []
    fidx = 0
    for tt, pl in iter_tags(payload, 4):
        if tt == 1: # ShowFrame
            frames.append(cur_ops)
            cur_ops = []
            fidx += 1
        elif tt == 26: # PlaceObject2
            cur_ops.append(parse_place2_op(pl))
        elif tt == 28: # RemoveObject2
            d = struct.unpack_from('<H', pl, 0)[0]
            cur_ops.append({'t': 'r', 'd': d})
        elif tt == 43: # FrameLabel
            lbl = pl[:pl.index(0)].decode('latin1')
            labels[lbl] = fidx
        elif tt == 12: # DoAction
            if has_action_stop(pl):
                if fidx not in stops:
                    stops.append(fidx)
        elif tt == 15: # StartSound (record sound trigger on timeline!)
            sid = struct.unpack_from('<H', pl, 0)[0]
            cur_ops.append({'t': 's', 'id': sid})
    res = {'fc': fcnt, 'l': labels, 'f': frames}
    if stops:
        res['st'] = stops
    return cid, res

def main():
    with open(SWF_PATH, 'rb') as f:
        data = f.read()
    body = zlib.decompress(data[8:])
    br = BitReader(body)
    stage_rect = br.read_rect()
    fps = br.read_u16() / 256.0
    frame_count = br.read_u16()
    start_pos = br.byte_pos()

    # Pass 1: ExportAssets so audio filenames are nice
    export_by_id = {}
    exports = {}
    for tt, pl in iter_tags(body, start_pos):
        if tt == 56:
            cnt = struct.unpack_from('<H', pl, 0)[0]
            p = 2
            for _ in range(cnt):
                cid = struct.unpack_from('<H', pl, p)[0]; p += 2
                end = pl.index(0, p)
                name = pl[p:end].decode('latin1')
                p = end + 1
                exports[name] = cid
                export_by_id[cid] = name

    shapes = {}
    bitmaps = {}
    sounds = {}
    sprites = {}
    main_frames = []
    main_cur = []
    main_labels = {}
    main_fidx = 0

    for tt, pl in iter_tags(body, start_pos):
        if tt == 2:
            cid, sh = parse_shape(pl, 1)
            shapes[str(cid)] = sh
        elif tt == 22:
            cid, sh = parse_shape(pl, 2)
            shapes[str(cid)] = sh
        elif tt == 32:
            cid, sh = parse_shape(pl, 3)
            shapes[str(cid)] = sh
        elif tt == 46:
            cid, sh = parse_morph_shape_start(pl)
            shapes[str(cid)] = sh
        elif tt in (20, 21, 35, 36):
            cid, fname, w, h = extract_bitmap(tt, pl)
            bitmaps[str(cid)] = {'f': fname, 'w': w, 'h': h}
        elif tt == 14:
            cid, fname = extract_sound(pl, export_by_id)
            if fname:
                sounds[str(cid)] = fname
        elif tt == 39:
            cid, sp = parse_sprite(pl)
            sprites[str(cid)] = sp
        elif tt == 26:
            main_cur.append(parse_place2_op(pl))
        elif tt == 28:
            d = struct.unpack_from('<H', pl, 0)[0]
            main_cur.append({'t': 'r', 'd': d})
        elif tt == 43:
            main_labels[pl[:pl.index(0)].decode('latin1')] = main_fidx
        elif tt == 1:
            main_frames.append(main_cur)
            main_cur = []
            main_fidx += 1

    sprites['0'] = {'fc': len(main_frames), 'l': main_labels, 'f': main_frames}

    manifest = {
        'stage': {'w': stage_rect[2], 'h': stage_rect[3], 'fps': fps},
        'exports': exports,
        'bitmaps': bitmaps,
        'sounds': sounds,
        'shapes': shapes,
        'sprites': sprites
    }

    out_json = os.path.join(OUT_DIR, 'swf_assets.json')
    with open(out_json, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, separators=(',', ':'))

    json_mb = os.path.getsize(out_json) / (1024 * 1024)
    print(f'Extracted successfully!')
    print(f'  Shapes:  {len(shapes)}')
    print(f'  Bitmaps: {len(bitmaps)}')
    print(f'  Sounds:  {len(sounds)}')
    print(f'  Sprites: {len(sprites)}')
    print(f'  JSON:    {out_json} ({json_mb:.2f} MB)')

if __name__ == '__main__':
    main()
