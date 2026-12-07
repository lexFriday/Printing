import { useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  quoteReferenceImageTypes,
  validateQuoteReferenceImage,
} from "@/lib/quoteReferenceImages";

export interface PendingReferenceImage {
  id: string;
  file: File;
  previewUrl: string;
}

export function appendPendingReferenceImages(
  existing: PendingReferenceImage[] | undefined,
  fileList: FileList | null,
  onError: (message: string) => void,
): PendingReferenceImage[] {
  const current = existing ?? [];
  if (!fileList || fileList.length === 0) return current;

  const added: PendingReferenceImage[] = [];
  for (const file of Array.from(fileList)) {
    const validationError = validateQuoteReferenceImage(file);
    if (validationError) {
      onError(validationError);
      continue;
    }
    added.push({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
    });
  }
  return [...current, ...added];
}

export function LineReferenceImagePicker({
  images,
  disabled,
  onAddFiles,
  onRemoveImage,
}: {
  images: PendingReferenceImage[];
  disabled: boolean;
  onAddFiles: (files: FileList | null) => void;
  onRemoveImage: (imageId: string) => void;
}) {
  const [showImagePicker, setShowImagePicker] = useState(images.length > 0);

  if (!showImagePicker && images.length === 0) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="px-0 text-muted-foreground"
        onClick={() => setShowImagePicker(true)}
        disabled={disabled}
      >
        <Upload className="h-4 w-4" /> Add reference image
      </Button>
    );
  }

  return (
    <div className="rounded-md border border-dashed bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            Item reference image
            {images.length > 0
              ? `: ${images.length} ${images.length === 1 ? "image" : "images"}`
              : ""}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Attach 1 or more design references for this line item.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {images.length === 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => setShowImagePicker(false)}
              disabled={disabled}
            >
              Close
            </Button>
          ) : null}
          <label className="inline-flex">
            <Input
              className="sr-only"
              type="file"
              multiple
              accept={quoteReferenceImageTypes.join(",")}
              disabled={disabled}
              onChange={(event) => {
                onAddFiles(event.target.files);
                event.target.value = "";
              }}
            />
            <span className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border bg-background px-2.5 text-xs font-medium shadow-xs hover:bg-accent hover:text-accent-foreground">
              <Upload className="h-3.5 w-3.5" />
              Add image
            </span>
          </label>
        </div>
      </div>

      {images.length > 0 ? (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {images.map((item) => (
            <div key={item.id} className="overflow-hidden rounded border bg-muted/20 p-2">
              <img
                src={item.previewUrl}
                alt={item.file.name}
                className="h-28 w-full rounded bg-white object-contain"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="truncate text-xs text-muted-foreground" title={item.file.name}>
                  {item.file.name}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                  disabled={disabled}
                  onClick={() => {
                    onRemoveImage(item.id);
                    if (images.length === 1) setShowImagePicker(false);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="sr-only">Remove</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
