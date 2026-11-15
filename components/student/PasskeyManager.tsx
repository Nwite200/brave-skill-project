"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Fingerprint, Loader2, Trash2 } from "lucide-react";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";

export type PasskeySummary = {
  id: string;
  label: string | null;
  deviceType: string | null;
  createdLabel: string;
  lastUsedLabel: string | null;
};

export function PasskeyManager({ initial }: { initial: PasskeySummary[] }) {
  const router = useRouter();
  const [supported, setSupported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setSupported(browserSupportsWebAuthn());
  }, []);

  const addPasskey = async () => {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const optionsRes = await fetch("/api/auth/passkey/register/options", { method: "POST" });
      const options = await optionsRes.json();
      if (!optionsRes.ok) {
        setError(options.error || "Could not start fingerprint setup.");
        return;
      }

      const attestation = await startRegistration({ optionsJSON: options });

      const verifyRes = await fetch("/api/auth/passkey/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response: attestation }),
      });
      const data = await verifyRes.json();
      if (!verifyRes.ok) {
        setError(data.error || "This device could not be added.");
        return;
      }
      setMessage("Fingerprint sign-in is now on for this device.");
      router.refresh();
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      setError(
        name === "NotAllowedError" || name === "AbortError"
          ? "Setup was cancelled. You can try again whenever you are ready."
          : "This browser or device could not create a fingerprint key. Try Chrome, Edge or Safari on a device with a screen lock.",
      );
    } finally {
      setBusy(false);
    }
  };

  const removePasskey = async (passkey: PasskeySummary) => {
    if (!window.confirm(`Remove fingerprint sign-in for “${passkey.label || "this device"}”?`)) return;
    setRemoving(passkey.id);
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/auth/passkey/${passkey.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not remove this device.");
        return;
      }
      setMessage("Fingerprint sign-in was removed from that device.");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setRemoving(null);
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#0B0E18] p-5">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#873BFF]/12 text-[#C9B8FF]"><Fingerprint size={14} /></span>
        <h2 className="text-[13.5px] font-semibold text-white">Fingerprint &amp; Face ID sign-in</h2>
      </div>
      <p className="mt-1.5 max-w-[560px] text-[10.5px] leading-relaxed text-[#7C8AA3]">
        Sign in without typing your password, using the fingerprint, face unlock or screen lock built into your device.
        It is free, works offline with the device sensor, and no fingerprint data ever reaches our servers — only a public key.
      </p>

      {message && <p className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200"><CheckCircle2 size={12} /> {message}</p>}
      {error && <p className="mt-3 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200"><AlertCircle size={12} className="mt-0.5 shrink-0" /> {error}</p>}

      {initial.length > 0 ? (
        <ul className="mt-4 divide-y divide-white/[0.06] rounded-xl border border-white/[0.06]">
          {initial.map((passkey) => (
            <li key={passkey.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Fingerprint size={15} className="shrink-0 text-[#C9B8FF]" />
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-medium text-white">{passkey.label || "This device"}</p>
                  <p className="text-[9.5px] text-[#6F7C90]">
                    Added {passkey.createdLabel}
                    {passkey.lastUsedLabel ? ` · Last used ${passkey.lastUsedLabel}` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => removePasskey(passkey)}
                disabled={removing === passkey.id}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-[#8492A6] transition hover:border-rose-400/30 hover:text-rose-200 disabled:opacity-50"
              >
                {removing === passkey.id ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />} Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-white/[0.09] px-3.5 py-3 text-[10.5px] text-[#6F7C90]">
          No fingerprint sign-in yet. Add this device to sign in with one touch next time.
        </p>
      )}

      {supported ? (
        <button type="button" onClick={addPasskey} disabled={busy} className="btn btn-primary btn-sm mt-4 h-9">
          {busy ? <Loader2 size={13} className="animate-spin" /> : <><Fingerprint size={13} /> Add this device</>}
        </button>
      ) : (
        <p className="mt-3 text-[10px] text-[#6F7C90]">
          This browser does not support fingerprint sign-in. Try Chrome, Edge or Safari on a device with a screen lock.
        </p>
      )}
    </div>
  );
}
