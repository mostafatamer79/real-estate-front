import type { CustomerServiceFeedback } from "@/lib/api";
import { formatTicketDateTime } from "@/lib/redesign-chat04-support";

export function ticketNumber(value?: string | null) {
  return value ? String(value).padStart(2, "0") : "—";
}

export function TicketReferences({ ticket, ar }: { ticket: CustomerServiceFeedback; ar: boolean }) {
  const line = (label: string, number: string, date?: string | null) => (
    <span className="block text-xs leading-6">
      <strong>{label} <bdi dir="ltr">{ticketNumber(number)}</bdi></strong>
      {" · "}
      {date ? <time dateTime={date}>{formatTicketDateTime(date, ar ? "ar" : "en")}</time>
        : ar ? "تاريخ الإغلاق غير مسجل" : "Closure date unavailable"}
    </span>
  );
  return (
    <span className="block">
      {ticket.complaintNumber && line(ar ? "رقم الشكوى" : "Complaint no.", ticket.complaintNumber, ticket.createdAt)}
      {ticket.registrationNumber && line(ar ? "رقم القيد" : "Registration no.", ticket.registrationNumber, ticket.createdAt)}
      {ticket.closureNumber && line(ar ? "رقم الإغلاق" : "Closure no.", ticket.closureNumber, ticket.closedAt)}
    </span>
  );
}
