#!/usr/bin/env node

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const https = require("https");
const os = require("os");
const tar = require("tar");
const AdmZip = require("adm-zip");

const platform = os.platform();
const arch = os.arch();

let mappedPlatform = platform;
if (platform === "win32") mappedPlatform = "windows";

let mappedArch = arch;
if (arch === "x64") mappedArch = "amd64";
// Add more mappings if needed, e.g., arm64

const ext = platform === "win32" ? ".zip" : ".tar.gz";

const cacheDir = path.join(os.homedir(), ".tinygo-cache");

async function getLatestVersion() {
  return new Promise((resolve, reject) => {
    https
      .get(
        "https://api.github.com/repos/tinygo-org/tinygo/releases/latest",
        {
          headers: { "User-Agent": "tinygo-wrapper" },
        },
        (res) => {
          let data = "";
          res.on("data", (chunk) => (data += chunk));
          res.on("end", () => {
            try {
              const json = JSON.parse(data);
              const tag = json.tag_name;
              resolve(tag.startsWith("v") ? tag.slice(1) : tag);
            } catch (e) {
              reject(e);
            }
          });
        }
      )
      .on("error", reject);
  });
}

async function download(url, dest) {
  return new Promise((resolve, reject) => {
    const request = (u) => {
      https
        .get(u, (response) => {
          if (response.statusCode === 302 || response.statusCode === 301) {
            const redirectUrl = response.headers.location;
            request(redirectUrl);
            return;
          }
          if (response.statusCode !== 200) {
            reject(new Error(`Failed to download: ${response.statusCode}`));
            return;
          }
          const file = fs.createWriteStream(dest);
          response.pipe(file);
          file.on("finish", () => {
            file.close(resolve);
          });
          file.on("error", reject);
        })
        .on("error", (err) => {
          fs.unlink(dest, () => {}); // Delete the file on error
          reject(err);
        });
    };
    request(url);
  });
}

async function downloadAndExtract() {
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  const version = await getLatestVersion();
  const downloadUrl = `https://github.com/tinygo-org/tinygo/releases/download/v${version}/tinygo${version}.${mappedPlatform}-${mappedArch}${ext}`;
  const tinygoDir = path.join(cacheDir, `tinygo-${version}`);
  const tinygoBin = path.join(
    tinygoDir,
    "bin",
    platform === "win32" ? "tinygo.exe" : "tinygo"
  );

  if (fs.existsSync(tinygoDir)) {
    return { tinygoBin };
  }

  console.log(`Downloading TinyGo ${version}...`);
  const tempFile = path.join(cacheDir, `tinygo${ext}`);
  await download(downloadUrl, tempFile);

  const tempExtractDir = path.join(cacheDir, "temp");
  if (!fs.existsSync(tempExtractDir)) {
    fs.mkdirSync(tempExtractDir, { recursive: true });
  }

  console.log("Extracting...");
  if (platform === "win32") {
    const zip = new AdmZip(tempFile);
    zip.extractAllTo(tempExtractDir, true);
  } else {
    await tar.extract({ file: tempFile, cwd: tempExtractDir });
  }

  const extractedTinygo = path.join(tempExtractDir, "tinygo");
  if (fs.existsSync(extractedTinygo)) {
    fs.renameSync(extractedTinygo, tinygoDir);
  } else {
    fs.renameSync(tempExtractDir, tinygoDir);
  }

  if (fs.existsSync(tempExtractDir)) {
    fs.rm(tempExtractDir, { recursive: true });
  }

  // Make executable on Unix-like systems
  if (platform !== "win32") {
    fs.chmodSync(tinygoBin, "755");
  }

  fs.unlinkSync(tempFile);
  return { tinygoBin };
}

async function main() {
  try {
    const { tinygoBin } = await downloadAndExtract();
    const args = process.argv.slice(2);
    execSync(`"${tinygoBin}" ${args.map((arg) => `"${arg}"`).join(" ")}`, {
      stdio: "inherit",
    });
  } catch (error) {
    console.error("Error:", error.message);
    process.exit(1);
  }
}

main();
