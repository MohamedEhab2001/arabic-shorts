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
module.exports = {choose};
