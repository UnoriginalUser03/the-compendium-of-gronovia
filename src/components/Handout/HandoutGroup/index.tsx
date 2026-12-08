import React, { useCallback, useMemo } from "react";
import { Handout } from "..";
import { useLightbox } from "../LightboxProvider";
import { handouts, handoutsById } from "../../../data/handouts";
import { HandoutDescription } from "../HandoutDescription";
import styles from "./styles.module.css";

interface HandoutGroupProps {
    ids?: string[]; // manual list of handout IDs
    session?: string; // filter by session name
    campaign?: string; // filter by campaign
    tags?: string[]; // filter by tags (all must match)
    size?: "sm" | "md" | "lg";
    children?: React.ReactNode; // optional custom wrapper
}

const EMPTY_TAGS: string[] = [];

export function HandoutGroup({
    ids,
    session,
    campaign,
    tags = EMPTY_TAGS,
    size = "md",
    children,
}: HandoutGroupProps) {
    const { openLightbox } = useLightbox();

    // Compute the list of handout IDs
    const filteredIds = useMemo(() => {
        if (ids && ids.length > 0) return ids;

        return handouts
            .filter(h => {
                const matchesSession = session ? h.session?.name === session : true;
                const matchesCampaign = campaign ? h.campaign === campaign : true;
                const matchesTags =
                    tags.length === 0 || tags.every(t => h.tags?.includes(t));
                return matchesSession && matchesCampaign && matchesTags;
            })
            .map(h => h.id);
    }, [ids, session, campaign, tags]);

    const galleryItems = useMemo(
        () =>
            filteredIds.flatMap((id) => {
                const handout = handoutsById.get(id);
                return handout ? [{ id, handout }] : [];
            }),
        [filteredIds]
    );

    const openGroup = useCallback((clickedId: string) => {
        const startIndex = galleryItems.findIndex(
            (item) => item.id === clickedId
        );
        if (startIndex < 0) return;

        const slides = galleryItems.map(({ handout }) => ({
            src: handout.url,
            title: handout.title,
            description: <HandoutDescription handout={handout} />,
        }));
        openLightbox(slides, startIndex);
    }, [galleryItems, openLightbox]);

    return (
        <div className={styles.grid}>
            {filteredIds.map(id => (
                <Handout
                    key={id}
                    id={id}
                    size={size}
                    group={filteredIds}
                    onOpenGallery={openGroup}
                />
            ))}
            {children}
        </div>
    );
}