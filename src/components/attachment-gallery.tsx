"use client";

import Image from "next/image";
import { Download, FileText, ImageIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { RawAttachment } from "@/domain/types";
import {
  formatAttachmentSize,
  readAttachmentBlob,
} from "@/lib/attachment-storage";

function ImageAttachment({ attachment }: { attachment: RawAttachment }) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    void readAttachmentBlob(attachment).then((blob) => {
      if (!active) return;
      if (!blob || typeof URL.createObjectURL !== "function") {
        setMissing(true);
        return;
      }
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment]);

  return (
    <button
      className="attachment-card image-attachment"
      type="button"
      disabled={!url}
      aria-label={url ? `查看图片 ${attachment.name}` : `图片 ${attachment.name}`}
      onClick={() => {
        if (url) window.open(url, "_blank", "noopener,noreferrer");
      }}
    >
      <span className="attachment-preview">
        {url ? (
          <Image
            src={url}
            alt={attachment.name}
            fill
            sizes="(max-width: 560px) 44vw, 220px"
            unoptimized
          />
        ) : (
          <ImageIcon size={22} aria-hidden="true" />
        )}
      </span>
      <span className="attachment-copy">
        <strong>{attachment.name}</strong>
        <small>{missing ? "本机文件暂不可读取" : formatAttachmentSize(attachment.size)}</small>
      </span>
    </button>
  );
}

function FileAttachment({ attachment }: { attachment: RawAttachment }) {
  const [downloading, setDownloading] = useState(false);
  const [missing, setMissing] = useState(false);

  async function download() {
    setDownloading(true);
    setMissing(false);
    const blob = await readAttachmentBlob(attachment);
    if (!blob || typeof URL.createObjectURL !== "function") {
      setMissing(true);
      setDownloading(false);
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = attachment.name;
    anchor.click();
    URL.revokeObjectURL(url);
    setDownloading(false);
  }

  return (
    <button
      className="attachment-card file-attachment"
      type="button"
      aria-label={`下载文件 ${attachment.name}`}
      onClick={() => void download()}
      disabled={downloading}
    >
      <span className="file-attachment-icon"><FileText size={20} aria-hidden="true" /></span>
      <span className="attachment-copy">
        <strong>{attachment.name}</strong>
        <small>{missing ? "文件暂不可读取" : formatAttachmentSize(attachment.size)}</small>
      </span>
      <Download size={15} aria-hidden="true" />
    </button>
  );
}

export function AttachmentGallery({
  attachments,
  compact = false,
}: {
  attachments: RawAttachment[];
  compact?: boolean;
}) {
  if (attachments.length === 0) return null;
  return (
    <div className={`attachment-gallery${compact ? " compact" : ""}`} aria-label="记录附件">
      {attachments.map((attachment) =>
        attachment.kind === "image" ? (
          <ImageAttachment attachment={attachment} key={attachment.id} />
        ) : (
          <FileAttachment attachment={attachment} key={attachment.id} />
        ),
      )}
    </div>
  );
}
