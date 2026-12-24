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
if (!existsSync(folder)) {
  console.error(
    "Usage: node scripts/make-upload.mjs <packed folder> [--review] [--to <folder>] [--move] [--allow-not-for-upload]",
  );
  process.exit(2);
}
const dist = take("--dist") ? resolve(take("--dist")) : undefined;
const result = verify(folder, { review, allowNotForUpload: allowNfu, ...(dist && { dist }) });
print(result, { colours: false });
if (!result.ok) {
  console.error("\nThe packed folder did not pass: no kit was made.");
  process.exit(1);
}
const appDir = [join(folder, "resources", "app"), join(folder, "Contents", "Resources", "app")].find((d) =>
  existsSync(join(d, "main.cjs")),
);
const config = JSON.parse(readFileSync(join(appDir, "steam.config.json"), "utf8"));
const build = result.build || {};
const nfu = !!build.notForUpload;
const name = lib.parseName(readFileSync(join(appDir, "game", "name.mjs"), "utf8"));
const kit = resolve(
  take("--to") ||
    join(desktopDir, `kit-${name.slug}-${review ? "REVIEW-" : ""}windows${nfu ? "-NOT-FOR-UPLOAD" : ""}`),
);
rmSync(kit, { recursive: true, force: true });
mkdirSync(join(kit, "upload"), { recursive: true });
if (args.includes("--move")) renameSync(folder, join(kit, "content"));
else cpSync(folder, join(kit, "content"), { recursive: true });

const nl = (text) => text.replace(/\r?\n/g, "\r\n");
if (nfu) {
  writeFileSync(
    join(kit, "upload", "NOT-FOR-UPLOAD.txt"),
    "This build was made for our own tests (its app id is not the game's). It must never be uploaded to Steam.\n",
  );
} else {
  const stamp =
    `${review ? "Reviewers' variant" : "Release"} ${build.version || ""} ${build.commit || ""}`.trim();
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
setlocal
cd /d "%~dp0"
title Upload to Steam
set "SCRIPT=app_build.vdf"
if /i "%~1"=="-preview" set "SCRIPT=app_build_preview.vdf"
echo.
if /i "%~1"=="-preview" echo PREVIEW: nothing will be uploaded, steamcmd only lists what would be.
if /i not "%~1"=="-preview" echo This uploads ${review ? "the REVIEWERS' VARIANT" : "the release build"} (app ${config.appId}, ${stamp}) to Steam.
echo.
if not exist "%~dp0..\\content\\" goto nocontent
if exist "%~dp0steamcmd\\steamcmd.exe" goto havesteamcmd
echo Downloading Valve's steamcmd (one time, from Valve's own server)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing 'https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip' -OutFile '%~dp0steamcmd.zip'; Expand-Archive -Force '%~dp0steamcmd.zip' '%~dp0steamcmd'"
if not exist "%~dp0steamcmd\\steamcmd.exe" goto nodownload
:havesteamcmd
echo.
echo Type the name of the Steam BUILD account (the Steamworks user made only for uploading), then press Enter.
set /p STEAMUSER=Build account name: 
if "%STEAMUSER%"=="" goto noname
echo.
echo steamcmd will ask for the password, then the Steam Guard code if there is one. Nothing you type is kept.
echo.
"%~dp0steamcmd\\steamcmd.exe" +login "%STEAMUSER%" +run_app_build "%~dp0%SCRIPT%" +quit
if errorlevel 1 goto failed
echo.
echo ==========================================================================================
if /i "%~1"=="-preview" goto previewdone
echo The upload is finished. NOTHING IS LIVE YET. Now, in your browser:
echo   1. Open https://partner.steamgames.com/apps/builds/${config.appId}
echo   2. Find the newest build (its description says "${stamp}").
${
  review
    ? `echo   3. Set it live on the beta branch for the reviewers (a branch with a password), not on default.
echo   4. Give the password to Valve in the build review form (Help us skip ahead: the DEV menu is on in this build).`
    : `echo   3. Set it live on a beta branch first and play it from your Steam library for five minutes.
echo   4. When it works, set it live on default and press Publish (Valve's review needs the build on default).`
}
echo ==========================================================================================
goto end
:previewdone
echo The preview is finished: steamcmd listed what it would upload. Run UPLOAD.bat again without -preview to upload.
goto end
:nocontent
echo The game's files are not beside this folder (the content folder is missing). Unzip the whole kit and run this from its upload folder.
goto end
:nodownload
echo Could not download steamcmd. Check the internet connection, or download steamcmd.zip from Valve's page and unzip it into the steamcmd folder here.
goto end
:noname
echo No account name was typed. Run this again.
goto end
:failed
echo.
echo steamcmd reported a problem (read its last lines above). Nothing is live. Common causes: a wrong password, a Steam Guard code typed late, or an account without the "Edit App Metadata" and "Publish App Changes To Steam" permissions.
:end
echo.
pause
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
