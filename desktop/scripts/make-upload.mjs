// Makes the folder that goes to Valve: one folder with the game's files in `content/` and, beside it (never inside it), `upload/` with a double-click
// UPLOAD.bat and the filled-in SteamPipe script. Zip it, send it to the Windows PC, unzip, double-click.
//   node scripts/make-upload.mjs <packed folder> [--review] [--to <folder>] [--move] [--allow-not-for-upload]
// The packed folder is checked first (verify-build.mjs): a build that fails is never put in a kit. A build marked NOT FOR UPLOAD (--allow-not-for-upload)
// gets a kit with NOT-FOR-UPLOAD in its name and no UPLOAD.bat at all, so it cannot be uploaded by mistake.
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { EXCLUDE, desktopDir, renderAppBuild } from "./steam-lib.mjs";
import { print, verify } from "./verify-build.mjs";

const require = createRequire(import.meta.url);
const lib = require("../lib.cjs");
const args = process.argv.slice(2);
const take = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const folder = resolve(
  args.find((a, i) => !a.startsWith("--") && !["--to", "--dist"].includes(args[i - 1])) || "",
);
const review = args.includes("--review");
const allowNfu = args.includes("--allow-not-for-upload");
// --selftest-kit <folder>: only the upload/ files, with made-up ids and no game (CI runs UPLOAD.bat -selftest from a folder with awkward characters in its name).
const selftest = take("--selftest-kit") ? resolve(take("--selftest-kit")) : null;
if (!selftest && !existsSync(folder)) {
  console.error(
    "Usage: node scripts/make-upload.mjs <packed folder> [--review] [--to <folder>] [--move] [--allow-not-for-upload]",
  );
  process.exit(2);
}
const dist = take("--dist") ? resolve(take("--dist")) : undefined;
const result = selftest
  ? { ok: true, build: { version: "0.0.0", commit: "selftest" } }
  : verify(folder, { review, allowNotForUpload: allowNfu, ...(dist && { dist }) });
if (!selftest) print(result, { colours: false });
if (!result.ok) {
  console.error("\nThe packed folder did not pass: no kit was made.");
  process.exit(1);
}
const appDir = selftest
  ? null
  : [join(folder, "resources", "app"), join(folder, "Contents", "Resources", "app")].find((d) =>
      existsSync(join(d, "main.cjs")),
    );
const config = selftest
  ? { appId: 1, depots: { windows: 2 } }
  : JSON.parse(readFileSync(join(appDir, "steam.config.json"), "utf8"));
const build = result.build || {};
const nfu = !!build.notForUpload;
const name = lib.parseName(
  readFileSync(
    selftest ? join(desktopDir, "..", "dist", "name.mjs") : join(appDir, "game", "name.mjs"),
    "utf8",
  ),
);
const kit = selftest
  ? selftest
  : resolve(
      take("--to") ||
        join(desktopDir, `kit-${name.slug}-${review ? "REVIEW-" : ""}windows${nfu ? "-NOT-FOR-UPLOAD" : ""}`),
    );
if (!selftest) rmSync(kit, { recursive: true, force: true });
mkdirSync(join(kit, "upload"), { recursive: true });
if (selftest) {
  /* (no game files) */
} else if (args.includes("--move")) renameSync(folder, join(kit, "content"));
else cpSync(folder, join(kit, "content"), { recursive: true });

const nl = (text) => text.replace(/\r?\n/g, "\r\n");
if (nfu) {
  writeFileSync(
    join(kit, "upload", "NOT-FOR-UPLOAD.txt"),
    "This build was made for our own tests (its app id is not the game's). It must never be uploaded to Steam.\n",
  );
} else {
  // (the description Steamworks shows for the build: the reviewers' variant goes to the same app and depot, so it must say what it is)
  const stamp = review
    ? "REVIEWERS ONLY - never set live on default (has the DEV menu)"
    : `RELEASE ${build.version || ""} ${build.commit || ""}`.replace(/\s+/g, " ").trim();
  const script = (preview) =>
    renderAppBuild({
      appId: config.appId,
      desc: stamp,
      contentRoot: "../content",
      buildOutput: "output",
      depots: [{ id: config.depots.windows, placeholder: "", map: ["*"], exclude: EXCLUDE }],
      sep: "\\",
    }).replace('"Preview" "0"', `"Preview" "${preview ? 1 : 0}"`);
  writeFileSync(join(kit, "upload", "app_build.vdf"), nl(script(false)));
  writeFileSync(join(kit, "upload", "app_build_preview.vdf"), nl(script(true)));
  const bat = `@echo off
rem Uploads this folder's game to Steam with Valve's own steamcmd. Double-click it. It never puts the build live: you do that in Steamworks.
rem The password and the Steam Guard code are asked by steamcmd itself: this file never sees, stores or logs them.
rem   UPLOAD.bat            upload      UPLOAD.bat -preview   list what would go, upload nothing      UPLOAD.bat -selftest   fetch and start steamcmd only
setlocal
set "KIT=%~dp0"
cd /d "%KIT%"
title Upload to Steam
rem steamcmd itself refuses to run from a folder whose path has letters outside plain English ("cannot run from a folder path that includes non-English characters").
powershell -NoProfile -Command "if ($env:KIT -match '[^\\x20-\\x7E]') { exit 1 }"
if errorlevel 1 goto nonascii
set "SCRIPT=app_build.vdf"
if /i "%~1"=="-preview" set "SCRIPT=app_build_preview.vdf"
echo.
if /i "%~1"=="-selftest" goto haveglue
if /i "%~1"=="-preview" echo PREVIEW: nothing will be uploaded, steamcmd only lists what would be.
if /i not "%~1"=="-preview" echo This uploads ${review ? "the REVIEWERS' VARIANT" : "the release build"} (app ${config.appId}) to Steam.
echo.
if not exist "%KIT%..\\content\\" goto nocontent
:haveglue
if exist "%KIT%steamcmd\\steamcmd.exe" goto havesteamcmd
echo Downloading Valve's steamcmd (one time, from Valve's own server)...
rem (Windows PowerShell started from inside PowerShell 7 would load the newer Archive module and break its unzip command: the zip is unpacked with tar, or .NET, never with that)
set "PSModulePath="
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing 'https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip' -OutFile (Join-Path $env:KIT 'steamcmd.zip')"
if not exist "%KIT%steamcmd.zip" goto nodownload
if not exist "%KIT%steamcmd\\" mkdir "%KIT%steamcmd"
tar -xf "%KIT%steamcmd.zip" -C "%KIT%steamcmd"
if exist "%KIT%steamcmd\\steamcmd.exe" goto havesteamcmd
powershell -NoProfile -ExecutionPolicy Bypass -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $env:KIT 'steamcmd.zip'), (Join-Path $env:KIT 'steamcmd'))"
if not exist "%KIT%steamcmd\\steamcmd.exe" goto nounpack
:havesteamcmd
rem (steamcmd updates itself on its very first start and may leave with an odd exit code then: one run lets it, whatever it says)
if not exist "%KIT%steamcmd\\package\\" "%KIT%steamcmd\\steamcmd.exe" +quit
if /i "%~1"=="-selftest" goto selftest
echo.
for /f "delims=" %%u in ('powershell -NoProfile -Command "$u = ''; while ($u -notmatch '^[A-Za-z0-9_]+$') { $u = Read-Host 'Name of the Steam BUILD account (the Steamworks user made only for uploading; letters, digits, underscore)' }; $u"') do set "STEAMUSER=%%u"
if "%STEAMUSER%"=="" goto noname
echo.
echo Step 1 of 2: logging in. steamcmd will ask for the password, then the Steam Guard code if there is one. Nothing you type is kept.
echo.
"%KIT%steamcmd\\steamcmd.exe" +login %STEAMUSER% +quit
if errorlevel 1 goto loginfailed
echo.
echo Step 2 of 2: uploading. This can take several minutes and shows nothing until it ends. Please wait.
"%KIT%steamcmd\\steamcmd.exe" +login %STEAMUSER% +run_app_build "%KIT%%SCRIPT%" +quit > "%KIT%steamcmd-log.txt" 2>&1
type "%KIT%steamcmd-log.txt"
if /i "%~1"=="-preview" goto previewdone
findstr /c:"Successfully finished" "%KIT%steamcmd-log.txt" >nul
if errorlevel 1 goto failed
echo.
echo ==========================================================================================
echo The upload is finished. NOTHING IS LIVE YET. Now, in your browser:
echo   1. Open https://partner.steamgames.com/apps/builds/${config.appId}
echo   2. Find the newest build (its description starts with "${stamp}").
${
  review
    ? `echo   3. Set it live on the beta branch for the reviewers (a branch with a password), NEVER on default.
echo   4. Give the password to Valve in the build review form (Help us skip ahead: the DEV menu is on in this build).`
    : `echo   3. Set it live on a beta branch first and play it from your Steam library for five minutes.
echo   4. When it works, set it live on default and press Publish (Valve's review needs the build on default).`
}
echo ==========================================================================================
goto end
:nonascii
echo THIS FOLDER'S PATH HAS LETTERS THAT STEAMCMD CANNOT HANDLE (for example an accented letter in a user name or a folder name).
echo Move the whole kit folder (content and upload together) to a plain path such as C:\\SteamUpload and run this again from there.
set "BADEXIT=1"
goto end
:selftest
"%KIT%steamcmd\\steamcmd.exe" +quit
if errorlevel 1 goto selftestfailed
echo SELFTEST OK: steamcmd was fetched and started from this folder.
goto end
:selftestfailed
echo SELFTEST FAILED: steamcmd did not start.
set "BADEXIT=1"
goto end
:previewdone
echo The preview is finished: steamcmd listed what it would upload (the log is steamcmd-log.txt beside this file). Run UPLOAD.bat again without -preview to upload.
goto end
:nocontent
echo The game's files are not beside this folder (the content folder is missing). Unzip the whole kit and run this from its upload folder.
goto end
:nodownload
echo STEP 1 OF 2 FAILED: steamcmd could not be downloaded. Check the internet connection, or download steamcmd.zip from Valve's page and put it in this folder.
set "BADEXIT=1"
goto end
:nounpack
echo STEP 2 OF 2 FAILED: steamcmd.zip was downloaded but could not be unpacked. Delete steamcmd.zip and run this again, or unzip it by hand into a folder called steamcmd beside this file.
set "BADEXIT=1"
goto end
:noname
echo No account name was typed. Run this again.
goto end
:loginfailed
echo.
echo The login did not work, so nothing was uploaded. The usual cause is a wrong password or a Steam Guard code typed too late. Run this again.
goto end
:failed
echo.
echo THE UPLOAD DID NOT FINISH. Nothing is live. Steamcmd's whole output is in steamcmd-log.txt beside this file (send it if you need help). The three usual causes:
echo   1. A wrong password, or a Steam Guard code that was late or wrong.
echo   2. The build account lacks the two permissions it needs in Steamworks: "Edit App Metadata" and "Publish App Changes To Steam".
echo   3. The depot id in this kit's app_build.vdf is not this app's (or the app id is wrong).
:end
echo.
if /i not "%~1"=="-selftest" pause
if defined BADEXIT exit /b 1
endlocal
`;
  writeFileSync(join(kit, "upload", "UPLOAD.bat"), nl(bat));
  writeFileSync(
    join(kit, "upload", "UPLOAD-PREVIEW.bat"),
    nl(`@echo off\r\ncall "%~dp0UPLOAD.bat" -preview\r\n`),
  );
}
writeFileSync(
  join(kit, "README.txt"),
  nl(`${name.name}: ${review ? "the reviewers' variant" : "the Steam release"}${nfu ? " (NOT FOR UPLOAD: our own tests)" : ""}
Built from commit ${build.commit}, version ${build.version}.

content\\   the game's files, exactly what goes into the Steam depot (${name.slug}.exe at its root)
upload\\    ${nfu ? "NOT-FOR-UPLOAD.txt: this kit has no upload script on purpose" : "UPLOAD.bat (double-click it), UPLOAD-PREVIEW.bat (lists what would go, uploads nothing) and the SteamPipe script"}
`),
);
console.log(`\nThe kit is at ${kit}${nfu ? " (NOT FOR UPLOAD)" : ""}`);
