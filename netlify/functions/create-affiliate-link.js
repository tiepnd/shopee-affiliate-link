const ALLOWED_SHOPEE_HOSTS = [
  "shopee.vn",
  "vn.shp.ee",
  "shope.ee",
  "s.shopee.vn",
  "s.shopee.com",
  "mall.shopee.vn",
];

const SHOPEE_PRODUCT_HOSTS = ["shopee.vn", "mall.shopee.vn"];

const MAX_REDIRECTS = 10;
const REDIRECT_TIMEOUT_MS = 8000;

function isShopeeHost(urlStr) {
  try {
    const { hostname } = new URL(urlStr);
    return ALLOWED_SHOPEE_HOSTS.some(
      (h) => hostname === h || hostname.endsWith("." + h)
    );
  } catch {
    return false;
  }
}

function isShopeeProductHost(urlStr) {
  try {
    const { hostname } = new URL(urlStr);
    return SHOPEE_PRODUCT_HOSTS.some(
      (h) => hostname === h || hostname.endsWith("." + h)
    );
  } catch {
    return false;
  }
}

function stripTrackingParams(urlStr) {
  try {
    const url = new URL(urlStr);
    const paramsToKeep = [];
    for (const [key, value] of url.searchParams) {
      if (!key.startsWith("utm_") && key !== "uls_trackid" && key !== "mmp_pid" && key !== "sp_atk" && key !== "xptdk" && key !== "d_id") {
        paramsToKeep.push([key, value]);
      }
    }
    url.search = "";
    paramsToKeep.forEach(([k, v]) => url.searchParams.set(k, v));
    return url.toString();
  } catch {
    return urlStr;
  }
}

async function resolveRedirects(url) {
  let currentUrl = url;

  for (let i = 0; i < MAX_REDIRECTS; i++) {
    if (isShopeeProductHost(currentUrl)) {
      return stripTrackingParams(currentUrl);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REDIRECT_TIMEOUT_MS);

    try {
      const res = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });

      clearTimeout(timeout);

      const location = res.headers.get("location");
      if (location && (res.status === 301 || res.status === 302 || res.status === 303 || res.status === 307 || res.status === 308)) {
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      if (res.status >= 200 && res.status < 400) {
        return stripTrackingParams(currentUrl);
      }

      return null;
    } catch (err) {
      clearTimeout(timeout);
      if (err.name === "AbortError") {
        return null;
      }
      return null;
    }
  }

  return isShopeeHost(currentUrl) ? stripTrackingParams(currentUrl) : null;
}

function normalizeSub_id(raw) {
  if (!raw || raw.trim() === "") {
    return "thuydung";
  }

  const parts = raw.trim().split("-");
  while (parts.length < 5) {
    parts.push("");
  }
  return parts.slice(0, 5).join("-");
}

function buildAffiliateLink(productUrl, affiliateId, subId) {
  const encoded = encodeURIComponent(productUrl);
  return `https://s.shopee.vn/an_redir?origin_link=${encoded}?&affiliate_id=${affiliateId}&sub_id=${subId}`;
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: corsHeaders(), body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: corsHeaders(),
      body: JSON.stringify({ success: false, error: "Method not allowed" }),
    };
  }

  const affiliateId = process.env.AFFILIATE_ID;
  if (!affiliateId) {
    return {
      statusCode: 503,
      headers: corsHeaders(),
      body: JSON.stringify({
        success: false,
        error: "Server chưa cấu hình Affiliate ID",
      }),
    };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch {
    return {
      statusCode: 400,
      headers: corsHeaders(),
      body: JSON.stringify({
        success: false,
        error: "Body không hợp lệ (cần JSON)",
      }),
    };
  }

  const { url, sub_id } = body;

  if (!url || typeof url !== "string" || url.trim() === "") {
    return {
      statusCode: 400,
      headers: corsHeaders(),
      body: JSON.stringify({
        success: false,
        error: "Vui lòng nhập link sản phẩm Shopee",
      }),
    };
  }

  const trimmedUrl = url.trim();

  if (!isShopeeHost(trimmedUrl)) {
    return {
      statusCode: 400,
      headers: corsHeaders(),
      body: JSON.stringify({
        success: false,
        error: "Link không thuộc Shopee. Vui lòng kiểm tra lại.",
      }),
    };
  }

  const resolvedUrl = await resolveRedirects(trimmedUrl);

  if (!resolvedUrl) {
    return {
      statusCode: 400,
      headers: corsHeaders(),
      body: JSON.stringify({
        success: false,
        error: "Không thể xử lý link. Vui lòng thử dán link sản phẩm đầy đủ (shopee.vn/product/...).",
      }),
    };
  }

  if (!isShopeeHost(resolvedUrl)) {
    return {
      statusCode: 400,
      headers: corsHeaders(),
      body: JSON.stringify({
        success: false,
        error: "Link sau khi xử lý không trỏ về Shopee.",
      }),
    };
  }

  const normalizedSubId = normalizeSub_id(sub_id);
  const affiliateLink = buildAffiliateLink(resolvedUrl, affiliateId, normalizedSubId);

  return {
    statusCode: 200,
    headers: corsHeaders(),
    body: JSON.stringify({
      success: true,
      affiliate_link: affiliateLink,
      resolved_url: resolvedUrl,
    }),
  };
};
