const fs = require("node:fs");
const path = require("node:path");
const {spawnSync} = require("node:child_process");

// Probe the driver with real frames. Listing FFmpeg encoders alone is insufficient.
function available() {
  const result = spawnSync("ffmpeg", ["-nostdin","-loglevel","error","-f","lavfi",
    "-i","color=s=1080x1920:r=30","-frames:v","2", ...nvenc.args,
    "-pix_fmt","yuv420p","-f","null","-"], {timeout:15000, windowsHide:true});
  return result.status === 0;
}

const cpu = {name:"libx264",args:["-c:v","libx264","-preset","medium","-crf","18"]};
const nvenc = {name:"h264_nvenc",args:["-c:v","h264_nvenc","-preset","p6","-rc","vbr","-cq","18","-b:v","0"]};

function choose(mode, probe = available) {
  if (mode === "cpu") return cpu;
  if (mode !== "nvenc" && mode !== "auto") throw Error("Invalid encoder");
  if (probe()) return nvenc;
  if (mode === "nvenc") throw Error("NVENC failed its encode probe");
  return cpu;
}

// Read IHDR before encoding. image2 would otherwise silently stop at a missing
// index. Keep display-referred RGB in the source precision until delivery.
function sequence(folder, count, overlay = false) {
  const header = Buffer.alloc(26);
  let size;
  for (let i = 0; i < count; i++) {
    const name = path.join(folder, String(i).padStart(6, "0") + ".png");
    const fd = fs.openSync(name, "r");
    try {
      if (fs.readSync(fd, header, 0, header.length, 0) !== header.length ||
          header.toString("hex", 0, 8) !== "89504e470d0a1a0a" ||
          header.toString("ascii", 12, 16) !== "IHDR") throw Error("Invalid PNG " + name);
    } finally {
      fs.closeSync(fd);
    }
    const w = header.readUInt32BE(16), h = header.readUInt32BE(20);
    const valid = overlay ? [8,16].includes(header[24]) && header[25] === 6
                          : header[24] === 16 && [2,6].includes(header[25]);
    if (!valid) throw Error((overlay ? "Expected RGBA overlay " : "Expected 16-bit RGB(A) ") + name);
    if (!w || !h || (size && size !== w + "x" + h)) throw Error("PNG dimensions changed at " + name);
    size = w + "x" + h;
  }
  return size;
}

// Fixed local names keep user paths out of FFmpeg filter expressions.
function subtitles(job, work) {
  const ext = path.extname(job.subtitles).toLowerCase();
  if (![".srt", ".ass"].includes(ext)) throw Error("Expected SRT or ASS captions");
  fs.copyFileSync(job.subtitles, path.join(work, "captions" + ext));
  let filter = "subtitles=filename=captions" + ext;
  if (job.font) {
    const suffix = path.extname(job.font).toLowerCase();
    if (![".ttf",".otf"].includes(suffix)) throw Error("Expected TTF or OTF font");
    fs.mkdirSync(path.join(work, "fonts"));
    fs.copyFileSync(job.font, path.join(work, "fonts", "face" + suffix));
    const family = job.fontFamily || spawnSync("fc-scan", ["-f", "%{family[0]}", path.resolve(job.font)],
      {encoding:"utf8", windowsHide:true}).stdout?.trim();
    if (!family || !/^[\p{L}\p{M}\p{N} ._-]+$/u.test(family))
      throw Error("Specify fontFamily or install fontconfig to identify the font");
    filter += ":fontsdir=fonts:force_style='Fontname=" + family + "'";
  }
  return filter;
}

function encodeSequence(job) {
  const {frames, count, fps, width=1920, height=1080, outputFps=30} = job;
  if (![count, fps, width, height, outputFps].every(n => Number.isSafeInteger(n) && n > 0) ||
      width % 2 || height % 2 || count > 1000000) throw Error("Invalid frame count, rate or size");
  const output = path.resolve(job.output);
  if (path.extname(output).toLowerCase() !== ".mp4" || fs.existsSync(output))
    throw Error("Choose an unused .mp4 output path");
  const size = sequence(frames, count);
  if (job.overlay && sequence(job.overlay, count, true) !== size) throw Error("Overlay dimensions mismatch");
  const total = Math.max(1, Math.round(count * outputFps / fps));
  const directory = path.dirname(output);
  fs.mkdirSync(directory, {recursive:true});
  const work = fs.mkdtempSync(path.join(directory, ".encode-"));
  try {
    const args = ["-nostdin", "-v", "error", "-xerror", "-filter_complex_threads", "1"];
    function input(dir) {
      const base = path.resolve(dir).replaceAll("%","%%");
      args.push("-f","image2","-framerate",String(fps),"-start_number","0",
                "-threads","1","-i",path.join(base,"%06d.png"));
    }
    input(frames);
    if (job.overlay) input(job.overlay);
    if (job.audio) args.push("-i",path.resolve(job.audio));
    const filters = [
      "trim=end_frame=" + count, "setpts=PTS-STARTPTS",
      "tpad=stop_mode=clone:stop=1", "fps=" + outputFps + ":round=near", "trim=end_frame=" + total,
      "scale=" + width + ":" + height + ":force_original_aspect_ratio=decrease:force_divisible_by=2" +
        ":flags=lanczos:out_color_matrix=bt709:out_range=tv",
      "format=yuv420p", "setsar=1", "pad=" + width + ":" + height + ":(ow-iw)/2:(oh-ih)/2"
    ];
    if (job.subtitles) filters.push(subtitles(job, work));
    // Keep the scene at 16 bits when combining straight-alpha text and brand layers.
    const base = job.overlay
      ? "[0:v]format=gbrp16le[scene];[1:v]split[pixels][alpha];" +
        "[pixels]format=gbrp16le[ink];[alpha]alphaextract,format=gbrp16le[mask];" +
        "[scene][ink][mask]maskedmerge,"
      : "[0:v]";
    args.push("-filter_complex",base + filters.join(",") + "[delivery]","-map","[delivery]");
    if (job.audio) args.push("-map",job.overlay ? "2:a:0" : "1:a:0",
      "-af","asetpts=PTS-STARTPTS,apad","-c:a","aac","-ar","48000","-b:a","192k");
    args.push("-t",String(total / outputFps),"-c:v","libx264","-threads","3","-preset","fast",
      "-crf","17","-pix_fmt","yuv420p","-colorspace","bt709","-color_primaries","bt709",
      "-color_trc","bt709","-movflags","+faststart","delivery.mp4");
    const run = spawnSync("ffmpeg", args, {cwd:work, encoding:"utf8", windowsHide:true});
    if (run.error) throw run.error;
    if (run.status !== 0) throw Error("PNG encoding failed. " + run.stderr.slice(-1400));
    fs.copyFileSync(path.join(work,"delivery.mp4"), output, fs.constants.COPYFILE_EXCL);
    return {output, width, height, fps:outputFps, frames:total, duration:total/outputFps,
            codec:"h264", format:"yuv420p", crf:17};
  } finally {
    fs.rmSync(work, {recursive:true, force:true});
  }
}

module.exports = {choose, encodeSequence};
if (require.main === module) {
  try {
    if (process.argv.length !== 3) throw Error("Usage: node engine/encoder.js job.json");
    const job = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
    console.log(JSON.stringify(encodeSequence(job)));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
