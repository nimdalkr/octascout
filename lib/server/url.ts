export class UrlValidationError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export function normalizeSubmittedUrl(input: string) {
  let value = input.trim();

  if (!value) {
    throw new UrlValidationError("INVALID_URL", "URL을 입력해 주세요.");
  }

  if (!/^https?:\/\//i.test(value)) {
    value = `https://${value}`;
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new UrlValidationError("INVALID_URL", "올바른 URL 형식이 아닙니다.");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new UrlValidationError("INVALID_URL", "http 또는 https URL만 지원합니다.");
  }

  if (url.pathname.match(/\.[a-z0-9]{2,8}$/i)) {
    throw new UrlValidationError(
      "INVALID_URL",
      "입력한 URL이 웹사이트가 아니라 파일 주소처럼 보입니다."
    );
  }

  url.hash = "";
  url.search = "";

  const normalized = url.toString();
  const hostname = url.hostname.replace(/^www\./i, "");

  return {
    normalizedUrl: normalized,
    hostname,
    displayName: hostname.split(".")[0] || hostname
  };
}

export function ensureDatabaseConfigured() {
  if (!process.env.DATABASE_URL) {
    throw new UrlValidationError(
      "DATABASE_NOT_CONFIGURED",
      "분석 작업을 만들기 전에 DATABASE_URL 설정이 필요합니다."
    );
  }
}
