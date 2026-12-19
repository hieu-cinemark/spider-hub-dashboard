// Mốc giờ duy nhất của dashboard: mọi "ngày" và giờ hiển thị đều theo giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7),
// không phụ thuộc múi giờ của trình duyệt. Timestamp từ API là ISO UTC.

export const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

const DAY_MS = 86_400_000;

type TimeInput = Date | string | number | null | undefined;

const VN_PARTS_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: VN_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

interface VnParts {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
}

/*** Chuyển đầu vào (Date, ISO, mili-giây) thành Date; chuỗi ISO không có múi giờ được coi là UTC. Trả về null nếu không hợp lệ. ***/
export function parseTime(input: TimeInput): Date | null {
  if (input === null || input === undefined || input === "") {
    return null;
  }

  let date: Date;
  if (input instanceof Date) {
    date = input;
  } else if (typeof input === "number") {
    date = new Date(input);
  } else {
    let text = input.trim();
    // Dạng "YYYY-MM-DD HH:mm:ss" hoặc ISO không có Z / offset: server ghi UTC nên thêm Z.
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(text) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
      text = `${text.replace(" ", "T")}Z`;
    }
    date = new Date(text);
  }

  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

/*** Tách một thời điểm thành các thành phần theo giờ Việt Nam. ***/
function vnParts(date: Date): VnParts {
  const parts: Record<string, string> = {};
  for (const part of VN_PARTS_FORMAT.formatToParts(date)) {
    parts[part.type] = part.value;
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

/*** Khoá ngày "YYYY-MM-DD" theo giờ Việt Nam của một thời điểm. Đầu vào không hợp lệ trả về chuỗi rỗng. ***/
export function vnDayKey(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

/*** Ngày hôm nay "YYYY-MM-DD" theo giờ Việt Nam. ***/
export function vnToday(): string {
  return vnDayKey(new Date());
}

/*** Dịch khoá ngày "YYYY-MM-DD" đi delta ngày (âm = lùi về trước), thuần lịch nên không lệch múi giờ. ***/
export function shiftDayKey(dayKey: string, deltaDays: number): string {
  const base = new Date(`${dayKey}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    return dayKey;
  }
  return new Date(base.getTime() + deltaDays * DAY_MS).toISOString().slice(0, 10);
}

/*** Giờ:phút theo giờ VN, dạng "HH:mm". ***/
export function formatVnTime(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.hour}:${p.minute}`;
}

/*** Giờ:phút:giây theo giờ VN, dạng "HH:mm:ss". ***/
export function formatVnClock(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.hour}:${p.minute}:${p.second}`;
}

/*** Ngày theo giờ VN, dạng "DD/MM/YYYY". ***/
export function formatVnDate(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.day}/${p.month}/${p.year}`;
}

/*** Ngày giờ theo giờ VN, dạng "HH:mm DD/MM/YYYY". ***/
export function formatVnDateTime(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.hour}:${p.minute} ${p.day}/${p.month}/${p.year}`;
}

/*** Ngày + tháng theo giờ VN, dạng "DD/MM" (nhãn trục biểu đồ). ***/
export function formatVnDayMonth(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.day}/${p.month}`;
}

/*** Ngày + tháng + giờ theo giờ VN, dạng "DD/MM HHh" (nhãn bucket theo giờ). ***/
export function formatVnDayHour(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.day}/${p.month} ${p.hour}h`;
}

/*** Ngày + tháng + giờ:phút theo giờ VN, dạng "DD/MM HH:mm". ***/
export function formatVnDayMonthTime(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.day}/${p.month} ${p.hour}:${p.minute}`;
}

/*** Giờ tròn theo giờ VN, dạng "HH:00". ***/
export function formatVnHourLabel(input: TimeInput): string {
  const date = parseTime(input);
  if (!date) {
    return "";
  }
  const p = vnParts(date);
  return `${p.hour}:00`;
}
