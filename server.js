const express = require('express');
const { Readable } = require('stream');
const app = express();

app.get('/', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.send("Shalaby Deep Proxy is Active! 🚀");

  try {
    const originUrl = new URL(targetUrl).origin;
    const proxyHeaders = {
      // يوزر ايجنت أندرويد عشان نضحك على السيرفر العنيد
      "User-Agent": "Dalvik/2.1.0 (Linux; U; Android 10; SM-G965F Build/QP1A.190711.020)",
      "Referer": originUrl + "/",
      "Origin": originUrl,
      "Accept": "*/*"
    };

    const response = await fetch(targetUrl, { headers: proxyHeaders, redirect: "follow" });

    if (!response.ok) return res.status(response.status).send("Target Error: " + response.status);

    const contentType = (response.headers.get("Content-Type") || "").toLowerCase();
    const isM3u8 = contentType.includes("mpegurl") || contentType.includes("m3u8") || targetUrl.includes(".m3u8");

    res.set("Access-Control-Allow-Origin", "*");

    // لو الملف M3U8، هنعدل الروابط اللي جواه عشان تمر من سيرفرنا
    if (isM3u8) {
      let m3u8Content = await response.text();
      const finalUrl = response.url;
      const baseUrl = finalUrl.substring(0, finalUrl.lastIndexOf('/') + 1);
      
      const protocol = req.headers['x-forwarded-proto'] || req.protocol;
      const host = req.headers.host;
      const proxyHost = `${protocol}://${host}`;

      m3u8Content = m3u8Content.replace(/URI="(.*?)"/g, (match, innerUrl) => {
          if (innerUrl.startsWith("data:")) return match;
          let absoluteUrl = innerUrl.startsWith('http') ? innerUrl : baseUrl + innerUrl;
          return `URI="${proxyHost}/?url=${encodeURIComponent(absoluteUrl)}"`;
      });

      m3u8Content = m3u8Content.replace(/^(?!#)(.*)$/gm, (match) => {
          const cleanMatch = match.trim();
          if (cleanMatch.length === 0) return match;
          let absoluteUrl = cleanMatch.startsWith('http') ? cleanMatch : baseUrl + cleanMatch;
          return `${proxyHost}/?url=${encodeURIComponent(absoluteUrl)}`;
      });

      res.set("Content-Type", "application/vnd.apple.mpegurl");
      res.send(m3u8Content);
    } else {
      // لو قطعة فيديو عادية، ابعتها للمشغل مباشرة
      res.set("Content-Type", contentType || "video/mp2t");
      Readable.fromWeb(response.body).pipe(res);
    }

  } catch (e) {
    res.status(500).send("Proxy Error: " + e.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
