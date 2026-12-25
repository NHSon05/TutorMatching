"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSavedTutors,
  saveTutor,
  unsaveTutor,
  type SavedTutorItem,
} from "@/lib/api/saved-tutors";

const savedTutorsKey = (userId: string | undefined) => [
  "saved-tutors",
  userId,
];

export function useSavedTutors(userId: string | undefined) {
  return useQuery({
    queryKey: savedTutorsKey(userId),
    queryFn: ({ signal }) => getSavedTutors(signal),
    enabled: Boolean(userId),
  });
}

export function useSavedTutor(
  tutorProfileId: string,
  userId: string | undefined,
  enabled: boolean
) {
  const queryClient = useQueryClient();
  const key = savedTutorsKey(userId);
  const list = useSavedTutors(enabled ? userId : undefined);
  const isSaved = Boolean(
    list.data?.some((item) => item.tutorProfileId === tutorProfileId)
  );
  const toggle = useMutation({
    mutationFn: (save: boolean) =>
      save ? saveTutor(tutorProfileId) : unsaveTutor(tutorProfileId),
    onSuccess: async (_result, save) => {
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<SavedTutorItem[]>(key, (items = []) =>
        save
          ? [
              { tutorProfileId, savedAt: new Date().toISOString() },
              ...items.filter((i) => i.tutorProfileId !== tutorProfileId),
            ]
          : items.filter((i) => i.tutorProfileId !== tutorProfileId)
      );
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  return { isSaved, isLoading: enabled && list.isPending, toggle };
}
