import { AlertTriangle, LoaderCircle, Inbox } from "lucide-react";

export function DemoDataBanner({ text = "Demo data — no live backend records are connected." }: { text?: string }) {
  return <div className="demo-data-banner" role="note">{text}</div>;
}

export function LoadingPanel({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="state-panel" role="status">
      <LoaderCircle className="state-spinner" size={22} />
      <p>{label}</p>
    </div>
  );
}

export function EmptyPanel({ title, text }: { title: string; text: string }) {
  return (
    <div className="state-panel" role="status">
      <Inbox size={22} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

export function ErrorPanel({ title = "Unable to load data", text = "Try again or reconnect when the FastAPI service is available." }: { title?: string; text?: string }) {
  return (
    <div className="state-panel state-error" role="alert">
      <AlertTriangle size={22} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
