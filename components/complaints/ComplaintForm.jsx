"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, LocateFixed } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import Input, { inputClasses } from "@/components/ui/Input";
import { useToast } from "@/components/providers/ToastProvider";
import { COMPLAINT_CATEGORIES, COMPLAINT_CATEGORY_LABELS } from "@/lib/constants";
import { ACCEPT_ATTRIBUTE, validateUploadMeta } from "@/lib/detection";
import { formatWardNumber } from "@/lib/format";
import { complaintSchema, getFieldErrors } from "@/lib/validators";

const MAX_DESCRIPTION = 1000;

// The "report a road problem" form. The browser checks first for instant feedback; the server checks again.
export default function ComplaintForm({ roads }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState({ category: "", description: "", latitude: "", longitude: "", roadId: "", roadName: "" });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const set = (patch) => setValues((current) => ({ ...current, ...patch }));

  function choosePhoto(file) {
    setErrors((current) => ({ ...current, image: undefined }));
    if (!file) return;
    const problem = validateUploadMeta(file);
    if (problem) {
      setPhoto(null);
      setPreview("");
      setErrors((current) => ({ ...current, image: problem }));
      return;
    }
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  }

  function chooseRoad(id) {
    const road = roads.find((r) => r.id === id);
    set({ roadId: id });
    // Start from the middle of the road when no location is filled in yet
    if (road?.latitude != null && !values.latitude && !values.longitude) set({ roadId: id, latitude: String(road.latitude), longitude: String(road.longitude) });
  }

  function useMyLocation() {
    if (!navigator.geolocation) return toast.error("Your browser cannot share its location.");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        set({ latitude: position.coords.latitude.toFixed(5), longitude: position.coords.longitude.toFixed(5) });
        toast.success("Location filled in.");
      },
      () => toast.error("Could not read your location. Type the coordinates instead."),
      { timeout: 10000 }
    );
  }

  async function submit(event) {
    event.preventDefault();
    setFormError("");
    const parsed = complaintSchema.safeParse(values);
    if (!parsed.success || errors.image) {
      setErrors({ ...(parsed.success ? {} : getFieldErrors(parsed.error)), ...(errors.image ? { image: errors.image } : {}) });
      return;
    }
    setErrors({});

    setBusy(true);
    try {
      const body = new FormData();
      for (const [key, value] of Object.entries(parsed.data)) if (value !== undefined && value !== "") body.append(key, String(value));
      if (photo) body.append("image", photo);
      const response = await fetch("/api/complaints", { method: "POST", body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not send your complaint. Please try again.");
        setBusy(false);
        return;
      }
      router.push(`/complaints/${data.complaint.complaintId}?created=1`);
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <Card className="space-y-5">
          <FormField id="category" label="What is the problem?" error={errors.category}>
            {(props) => (
              <select {...props} value={values.category} onChange={(e) => set({ category: e.target.value })} className={inputClasses}>
                <option value="">Choose a category</option>
                {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{COMPLAINT_CATEGORY_LABELS[c]}</option>)}
              </select>
            )}
          </FormField>

          <FormField id="description" label="Describe it" error={errors.description} hint={`${values.description.length}/${MAX_DESCRIPTION}. Say where exactly it is and what makes it dangerous.`}>
            {(props) => (
              <textarea {...props} rows={5} maxLength={MAX_DESCRIPTION} value={values.description} onChange={(e) => set({ description: e.target.value })} className={`${inputClasses} h-auto py-2`} placeholder="Example: Deep pothole in the left lane near the bus stop. Two-wheelers swerve to avoid it." />
            )}
          </FormField>

          <FormField id="image" label="Photo (optional)" error={errors.image} hint="JPG, PNG or WebP, up to 4 MB. A clear photo helps the officer decide faster.">
            {(props) => (
              <div>
                <label htmlFor="image" className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-5 text-center hover:bg-surface-muted">
                  {preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview} alt="Preview of the chosen photo" className="max-h-48 rounded-lg" />
                  ) : (
                    <>
                      <ImagePlus className="h-7 w-7 text-muted" aria-hidden="true" />
                      <span className="text-sm font-medium">Click to choose a photo</span>
                    </>
                  )}
                  {photo && <span className="text-xs text-muted">{photo.name}</span>}
                </label>
                <input {...props} type="file" accept={ACCEPT_ATTRIBUTE} className="sr-only" onChange={(e) => choosePhoto(e.target.files?.[0])} />
                {photo && (
                  <button type="button" onClick={() => { setPhoto(null); setPreview(""); document.getElementById("image").value = ""; }} className="mt-2 text-sm font-medium text-brand underline-offset-2 hover:underline">
                    Remove photo
                  </button>
                )}
              </div>
            )}
          </FormField>
        </Card>
      </div>

      <div className="space-y-5 lg:col-span-2">
        <Card className="space-y-4">
          <h2 className="font-semibold">Where is it?</h2>
          <FormField id="roadId" label="Road (optional)" error={errors.roadId} hint="Leave empty and we will match the nearest road to your location.">
            {(props) => (
              <select {...props} value={values.roadId} onChange={(e) => chooseRoad(e.target.value)} className={inputClasses}>
                <option value="">Not sure / not listed</option>
                {roads.map((r) => <option key={r.id} value={r.id}>{r.name}{r.ward ? ` (${formatWardNumber(r.ward)})` : ""}</option>)}
              </select>
            )}
          </FormField>
          <FormField id="roadName" label="Landmark or road name (optional)" error={errors.roadName}>
            {(props) => <Input {...props} value={values.roadName} onChange={(e) => set({ roadName: e.target.value })} maxLength={120} placeholder="Near the Civil Lines bus stop" />}
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="latitude" label="Latitude" error={errors.latitude}>
              {(props) => <Input {...props} inputMode="decimal" value={values.latitude} onChange={(e) => set({ latitude: e.target.value })} />}
            </FormField>
            <FormField id="longitude" label="Longitude" error={errors.longitude}>
              {(props) => <Input {...props} inputMode="decimal" value={values.longitude} onChange={(e) => set({ longitude: e.target.value })} />}
            </FormField>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={useMyLocation}>
            <LocateFixed className="h-4 w-4" aria-hidden="true" /> Use my current location
          </Button>
        </Card>

        {formError && <Alert tone="error">{formError}</Alert>}
        <Button type="submit" loading={busy} className="w-full">{busy ? "Sending..." : "Send complaint"}</Button>
      </div>
    </form>
  );
}
