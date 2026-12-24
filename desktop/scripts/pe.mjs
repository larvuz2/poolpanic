// A reader for Windows executables (PE files): what a .exe, .dll or .node imports, and the name, version and icon stamped into it. No dependencies,
// so CI and the checks can use it anywhere. Only what the verifier (verify-build.mjs) needs.

const u16 = (b, o) => b.readUInt16LE(o);
const u32 = (b, o) => b.readUInt32LE(o);
const cstring = (b, o) => {
  let end = o;
  while (end < b.length && b[end] !== 0 && end - o < 260) end++;
  return b.toString("latin1", o, end);
};

// null when the buffer is not a PE file.
export function parsePE(b) {
  if (b.length < 0x100 || b.toString("latin1", 0, 2) !== "MZ") return null;
  const pe = u32(b, 0x3c);
  if (pe + 24 > b.length || b.toString("latin1", pe, pe + 4) !== "PE\0\0") return null;
  const machine = u16(b, pe + 4),
    count = u16(b, pe + 6),
    optSize = u16(b, pe + 20),
    opt = pe + 24,
    magic = u16(b, opt);
  if (magic !== 0x10b && magic !== 0x20b) return null;
  const plus = magic === 0x20b;
  const dirs = opt + (plus ? 112 : 96);
  const dir = (i) => ({ rva: u32(b, dirs + i * 8), size: u32(b, dirs + i * 8 + 4) });
  const sections = [];
  for (let i = 0; i < count; i++) {
    const s = opt + optSize + i * 40;
    sections.push({ va: u32(b, s + 12), vsize: u32(b, s + 8), raw: u32(b, s + 20), rawSize: u32(b, s + 16) });
  }
  const off = (rva) => {
    for (const s of sections)
      if (rva >= s.va && rva < s.va + Math.max(s.vsize, s.rawSize)) return rva - s.va + s.raw;
    return -1;
  };
  const imports = [];
  const imp = dir(1);
  if (imp.rva) {
    for (let o = off(imp.rva); o > 0 && o + 20 <= b.length; o += 20) {
      if (u32(b, o + 12) === 0 && u32(b, o) === 0) break;
      const n = off(u32(b, o + 12));
      if (n > 0) imports.push(cstring(b, n));
    }
  }
  const delay = [];
  const dl = dir(13);
  if (dl.rva) {
    for (let o = off(dl.rva); o > 0 && o + 32 <= b.length; o += 32) {
      if (u32(b, o + 4) === 0) break;
      const n = off(u32(b, o + 4));
      if (n > 0) delay.push(cstring(b, n));
    }
  }
  const info = { machine, plus, imports, delay, version: {}, icons: 0, iconGroups: 0 };
  // Resources: a tree of type, name, language. We want the version block (type 16) and the icons (3: pictures, 14: the groups).
  const res = dir(2);
  if (res.rva) {
    const base = off(res.rva);
    const entries = (at) => {
      const out = [];
      const n = u16(b, at + 12) + u16(b, at + 14);
      for (let i = 0; i < n; i++) {
        const e = at + 16 + i * 8;
        const id = u32(b, e),
          to = u32(b, e + 4);
        out.push({ id, dir: !!(to & 0x80000000), at: base + (to & 0x7fffffff) });
      }
      return out;
    };
    const leaves = (entry) => {
      const found = [];
      const walk = (x, depth) => {
        if (!x.dir) return found.push(x.at);
        if (depth > 3) return;
        for (const c of entries(x.at)) walk(c, depth + 1);
      };
      walk(entry, 0);
      return found;
    };
    try {
      for (const type of entries(base)) {
        if (!type.dir || ![3, 14, 16].includes(type.id)) continue;
        const data = leaves(type);
        if (type.id === 3) info.icons += data.length;
        if (type.id === 14) info.iconGroups += data.length;
        if (type.id === 16 && data[0] !== undefined) {
          const o = off(u32(b, data[0])),
            size = u32(b, data[0] + 4);
          if (o > 0) {
            const text = b.toString("utf16le", o, Math.min(o + size, b.length));
            for (const key of [
              "ProductName",
              "FileDescription",
              "FileVersion",
              "ProductVersion",
              "LegalCopyright",
              "CompanyName",
              "OriginalFilename",
              "InternalName",
            ]) {
              const m = new RegExp(key + "\u0000+([^\u0000]+)").exec(text);
              if (m) info.version[key] = m[1];
            }
          }
        }
      }
    } catch {}
  }
  return info;
}

// ---- what is part of Windows ------------------------------------------------------------------------------------------------------
// DLL names a program may import and expect on any Windows 10 or 11 (lower case, without the extension). A name that is not here, and is not a file
// beside the program, is something a clean machine may not have.
const SYSTEM = new Set(
  (
    "kernel32 kernelbase ntdll user32 gdi32 gdi32full advapi32 shell32 ole32 oleaut32 comdlg32 comctl32 shlwapi ws2_32 wsock32 crypt32 bcrypt bcryptprimitives " +
    "ncrypt winmm version imm32 setupapi cfgmgr32 dwmapi uxtheme d3d9 d3d10 d3d10_1 d3d11 d3d12 dxgi dxcore dcomp d2d1 dwrite dbghelp dbgcore psapi iphlpapi netapi32 " +
    "secur32 sspicli rpcrt4 userenv wtsapi32 powrprof winhttp wininet mswsock dnsapi normaliz shcore msctf oleacc uiautomationcore hid winspool dinput8 dinput " +
    "xinput1_3 xinput1_4 xinput9_1_0 mf mfplat mfreadwrite propsys dhcpcsvc ntmarta wldap32 cryptui wintrust authz avrt comsvcs msi usp10 ucrtbase msvcrt gdiplus " +
    "opengl32 glu32 mmdevapi audioses ksuser mscms windowscodecs wevtapi urlmon cabinet devobj wlanapi rtworkq dxva2 evr msacm32 winscard wer bcd samcli " +
    "netutils wkscli srvcli sxs apphelp credui d3d8 ddraw dsound esent fltlib mpr msvfw32 nsi pdh rasapi32 rasman sensapi shfolder tapi32 vssapi wbemcomn " +
    "winsta wsnmp32 xmllite twinapi.appcore oledlg olepro32 ntdsapi cryptsp cryptbase profapi wdmaud winmmbase"
  ).split(" "),
);
const base = (name) =>
  String(name)
    .toLowerCase()
    .replace(/\.(dll|drv)$/, "");
export const isSystemDll = (name) => /^(api|ext)-ms-win-/i.test(String(name)) || SYSTEM.has(base(name));
// The Visual C++ runtime's own DLLs: not part of Windows, installed by the Visual C++ Redistributable (Steamworks > Installation > Redistributables).
export const isVcRuntime = (name) =>
  /^(vcruntime140|msvcp140|concrt140|vccorlib140|vcomp140|mfc140|msvcr\d+|msvcp\d{2,3})/i.test(String(name));
// A debug build's runtime ("…d.dll"): players do not have it, ever.
export const isDebugRuntime = (name) =>
  /^(vcruntime140d|vcruntime140_1d|msvcp140d|ucrtbased|msvcr\d+d|msvcp\d+d|concrt140d)\.dll$/i.test(
    String(name),
  );
