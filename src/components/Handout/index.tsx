import React, { useCallback } from "react";
import Image from '@theme/IdealImage';
import { handoutsById } from "../../data/handouts";
import { HandoutDescription } from "./HandoutDescription";
import { useLightbox } from "./LightboxProvider";
import styles from "./styles.module.css";
import useBaseUrl from "@docusaurus/useBaseUrl";

interface HandoutProps {
  id: string;
  children?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  group?: string[];
  onOpenGallery?: (id: string) => void;
}

export function Handout({ id, children, size = "md", group, onOpenGallery }: HandoutProps) {
  const { openLightbox } = useLightbox();
  const handout = handoutsById.get(id);
  const resolvedUrl = useBaseUrl(handout?.url ?? "");

  const open = useCallback(() => {
    if (!handout) return;
    if (onOpenGallery) {
      onOpenGallery(id);
      return;
    }

    const items = group?.length
      ? group.flatMap((groupId) => {
          const item = handoutsById.get(groupId);
          return item ? [{ id: groupId, handout: item }] : [];
        })
      : [{ id, handout }];

    const startIndex = items.findIndex((item) => item.id === id);
    if (startIndex < 0) return;

    openLightbox(
      items.map(({ handout: item }) => ({
        src: item.url,
        title: item.title,
        description: <HandoutDescription handout={item} />,
      })),
      startIndex
    );
  }, [group, handout, id, onOpenGallery, openLightbox]);

  if (!handout) return <span>[Missing handout: {id}]</span>;

  return children ? (
    <span className={styles.inline} onClick={open}>
      {children}
    </span>
  ) : (
    <div className={`${styles.card} ${styles[size]}`} onClick={open}>
      <Image img={resolvedUrl} alt={handout.title} className={styles.thumbnail} />
      <div className={styles.cardTitle}>{handout.title}</div>
    </div>
  );
}
