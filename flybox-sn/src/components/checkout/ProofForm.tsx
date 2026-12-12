"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { detectFileType, LIMITS } from "@/lib/file-signature";

export function ProofForm({ number, token, allowFile }: { number: string; token: string; allowFile: boolean }) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const onFile = async (f: File | null) => {
    setError(null);
    if (!f) return setFile(null);
    if (f.size > LIMITS.proofBytes) { setError("Fichier trop volumineux (4 Mo maximum)."); return; }
    const head = new Uint8Array(await f.slice(0, 16).arrayBuffer());
    const t = detectFileType(head);
    if (!t || t.kind !== "image") { setError("Formats acceptés : JPG, PNG, WEBP."); return; }
    setFile(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reference.trim().length < 4 && !file) { setError("Indiquez la référence de transaction ou joignez une capture."); return; }
    setSending(true);
    setError(null);
    const fd = new FormData();
    fd.set("token", token);
    fd.set("reference", reference.trim());
    if (file) fd.set("file", file);
    try {
      const res = await fetch(`/api/orders/${number}/proof`, { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Envoi impossible, veuillez réessayer.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible");
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="font-extrabold">J&apos;ai effectué le paiement</p>
      <div>
        <label htmlFor="ref" className="label">Référence de la transaction</label>
        <input id="ref" className="input" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} placeholder="Ex. ID de transaction reçu par SMS" />
      </div>
      {allowFile && (
        <div>
          <label htmlFor="proof" className="label">Capture d&apos;écran du paiement <span className="font-normal text-slate2">(facultatif)</span></label>
          <input id="proof" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-night file:px-4 file:py-2 file:text-sm file:font-bold file:text-white" />
        </div>
      )}
      {error && <p className="text-sm font-semibold text-red-600" role="alert">{error}</p>}
      <button className="btn-dark" disabled={sending}>
        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Envoyer pour vérification
      </button>
    </form>
  );
}
