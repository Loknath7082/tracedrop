import { APP_NAME } from "./core/constants";

export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas font-sans text-ink">
      <div className="text-center">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <span className="inline-block h-3 w-3 rounded-full bg-accent" aria-hidden="true" />
          {APP_NAME}
        </h1>
        <p className="mt-2 text-muted">M1 Scaffold Ready</p>
      </div>
    </main>
  );
}
