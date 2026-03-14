export const config = {
  runtime: 'edge', // دي الميزة السحرية اللي بتخليه سريع جداً وميفصلش
};

export default async function (req) {
  const url = new URL(req.url);
  const targetUrl = url.searchParams.get("url");

  if (!targetUrl) {
    return new Response("Shalaby Vercel Proxy is Active! 🚀", { status: 200 });
  }

  try {
    const originUrl = new URL(targetUrl).origin;
    const proxyHeaders = {
      // اليوزر ايجنت السحري عشان نعدي من arabic-ch
      "User-Agent": "Dalvik/2.1.0 (Linux; U; Android 10; SM-G965F Build/QP1A.190711.020)",
      "Referer": originUrl + "/",
      "Origin": originUrl,
      "Accept": "*/*"
    };

    const response = await fetch(targetUrl, { headers: proxyHeaders, redirect: "follow" });

    if (!response.ok) return new Response("Target Error", { status: response.status });

    const contentType = (response.headers.get("Content-Type") || "").toLowerCase();
    const isM3u8 = contentType.includes("mpegurl") || contentType.includes("m3u8") || targetUrl.includes(".m3u8");

    if (isM3u8) {
      let m3u8Content = await response.text();
      const finalUrl = response.url;
      const baseUrl = finalUrl.substring(0, finalUrl.lastIndexOf('/') + 1);
      
      // الرابط بتاع Vercel بتاعك
      const proxyHost = url.origin + "/api"; 

      m3u8Content = m3u8Content.replace(/URI="(.*?)"/g, (match, innerUrl) => {
          if (innerUrl.startsWith("data:")) return match;
          let absoluteUrl = innerUrl.startsWith('http') ? innerUrl : baseUrl + innerUrl;
          return `URI="${proxyHost}?url=${encodeURIComponent(absoluteUrl)}"`;
      });

      m3u8Content = m3u8Content.replace(/^(?!#)(.*)$/gm, (match) => {
          const cleanMatch = match.trim();
          if (cleanMatch.length === 0) return match;
          let absoluteUrl = cleanMatch.startsWith('http') ? cleanMatch : baseUrl + cleanMatch;
          return `${proxyHost}?url=${encodeURIComponent(absoluteUrl)}`;
      });

      return new Response(m3u8Content, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Content-Type": "application/vnd.apple.mpegurl",
          "Cache-Control": "no-cache"
        }
      });
    } else {
      // بث الفيديو مباشرة
      return new Response(response.body, {
        status: response.status,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Content-Type": contentType || "video/mp2t",
          "Cache-Control": "no-cache"
        }
      });
    }
  } catch (e) {
    return new Response("Proxy Error: " + e.message, { status: 500 });
  }
}
