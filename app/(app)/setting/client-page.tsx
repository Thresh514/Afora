"use client";
import { MascotSettings } from "@/components/MascotCompanion";
import { useSearchParams } from "next/navigation";

import { getIsGroupAdmin } from "@/lib/client-queries";
import { useWorkspaceQuery, invalidateWorkspace } from "@/hooks/useWorkspaceQuery";
import { useUser } from "@/lib/auth-client";
import { updateUserProfile, updateUserAvatar } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { getUserMatchingPreference } from "@/lib/client-queries";
import {
  updateUserMatchingPreference,
  updateUserParticipationPreferences,
} from "@/lib/client-actions";
import WorkspacePreferenceSettings from "@/components/WorkspacePreferenceSettings";
import { useState, useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { User, Shield, Sparkles, Pencil } from "lucide-react";
import { useForm, SubmitHandler } from "react-hook-form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { normalizePortfolioUrl } from "@/lib/portfolio-url";
import RecoveryCodeSettings from "@/components/RecoveryCodeSettings";

type ProfileInputs = {
  displayName: string;
  demographic: string;
  gender: string;
  portfolioUrl: string;
};

/** Which profile row is in inline-edit mode (only one at a time). */
type ProfileEditField = "name" | "gender" | "demographic" | "portfolio";

const GENDER_OPTIONS = ["Male", "Female", "Other"] as const;
const DEMOGRAPHIC_OPTIONS = [
  "Middle/High School Student",
  "College Student",
  "Professional",
  "Personal",
] as const;

const DEMO_SELECT_FIELDS: {
  key: keyof Pick<ProfileInputs, "gender" | "demographic">;
  label: string;
  options: readonly string[];
  inputId: string;
}[] = [
  { key: "gender", label: "Gender", options: GENDER_OPTIONS, inputId: "settings-gender" },
  {
    key: "demographic",
    label: "Demographic",
    options: DEMOGRAPHIC_OPTIONS,
    inputId: "settings-demographic",
  },
];

const AVATAR_MAX_BYTES = 10 * 1024 * 1024;

// Resize on the client so even a large original stays within the server action upload limit.
async function prepareAvatar(file: File): Promise<FormData> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to process photo");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Unable to process photo"))),
        "image/webp",
        0.85
      );
    });
    const form = new FormData();
    form.append("avatar", image, "avatar.webp");
    return form;
  } finally {
    bitmap.close();
  }
}

function SettingPage() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "avatar" ? "avatar" : "profile");
  useEffect(() => {
    if (searchParams.get("tab") === "avatar") setTab("avatar");
  }, [searchParams]);
  const { user, refreshProfile } = useUser();
  const [allowMatching, setAllowMatching] = useState<boolean>(true);
  const [preferences, matchingLoading] = useWorkspaceQuery(
    "preferences:participation",
    getUserMatchingPreference
  );
  const [allowTaskAssignment, setAllowTaskAssignment] = useState<boolean>(true);
  const [allowGroupEvaluation, setAllowGroupEvaluation] = useState<boolean>(true);
  const [isAdmin = false, adminCheckLoading] = useWorkspaceQuery("me:group-admin", getIsGroupAdmin);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [adminBulkLoading, setAdminBulkLoading] = useState(false);
  const [profileEditField, setProfileEditField] = useState<ProfileEditField | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const {
    handleSubmit: handleProfileSubmit,
    formState: { errors: profileErrors, isSubmitting: profileSubmitting },
    setValue: setProfileValue,
    register,
    reset,
    watch,
  } = useForm<ProfileInputs>({
    shouldUnregister: false,
    defaultValues: {
      displayName: "",
      gender: "",
      demographic: "",
      portfolioUrl: "",
    },
  });

  const { ref: rhfDisplayNameRef, ...displayNameInputProps } = register("displayName", {
    required: "Name is required",
    maxLength: {
      value: 120,
      message: "Name is too long",
    },
  });

  const profileName = user?.name;
  const profileGender = user?.gender;
  const profileDemographic = user?.demographic;
  const profilePortfolio = user?.portfolioUrl;
  const profileId = user?.id;

  useEffect(() => {
    if (!profileId) return;
    reset({
      displayName: profileName || "",
      gender: profileGender || "",
      demographic: profileDemographic || "",
      portfolioUrl: profilePortfolio || "",
    });
  }, [profileId, profileName, profileGender, profileDemographic, profilePortfolio, reset]);

  const displayNameWatch = watch("displayName");

  useEffect(() => {
    if (profileEditField !== "name") return;
    const id = requestAnimationFrame(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    });
    return () => cancelAnimationFrame(id);
  }, [profileEditField]);

  const cancelProfileInlineEdit = useCallback(() => {
    if (!user || !profileEditField) return;
    if (profileEditField === "name") {
      setProfileValue("displayName", user.name);
    } else if (profileEditField === "gender") {
      setProfileValue("gender", (user.gender as string) || "");
    } else if (profileEditField === "demographic") {
      setProfileValue("demographic", (user.demographic as string) || "");
    } else {
      setProfileValue("portfolioUrl", user.portfolioUrl || "");
    }
    setProfileEditField(null);
  }, [user, profileEditField, setProfileValue]);

  const clearProfileInlineEdit = useCallback(() => setProfileEditField(null), []);

  const onProfileSubmit: SubmitHandler<ProfileInputs> = async (data) => {
    if (!user) return;

    const trimmedName = data.displayName.trim();
    if (!trimmedName) {
      toast.error("Please enter your name");
      return;
    }

    const nameChanged = trimmedName !== user.name;

    const currentGender = user.gender;
    const currentDemographic = user.demographic;
    const currentPortfolio = user.portfolioUrl || "";
    let nextPortfolio = "";
    try {
      nextPortfolio = normalizePortfolioUrl(data.portfolioUrl);
    } catch {
      toast.error("Enter a valid portfolio link");
      return;
    }

    const updatedMetadata: Partial<Pick<ProfileInputs, "gender" | "demographic" | "portfolioUrl">> =
      {};
    if (data.gender && data.gender !== currentGender) {
      updatedMetadata.gender = data.gender;
    }
    if (data.demographic && data.demographic !== currentDemographic) {
      updatedMetadata.demographic = data.demographic;
    }
    if (nextPortfolio !== currentPortfolio) {
      updatedMetadata.portfolioUrl = nextPortfolio;
    }

    const hasMetaChanges = Object.keys(updatedMetadata).length > 0;

    if (!nameChanged && !hasMetaChanges) {
      clearProfileInlineEdit();
      toast.success("Profile is already up to date");
      return;
    }

    try {
      await updateUserProfile({
        ...(nameChanged ? { displayName: trimmedName } : {}),
        ...(updatedMetadata.gender ? { gender: updatedMetadata.gender } : {}),
        ...(updatedMetadata.demographic ? { demographic: updatedMetadata.demographic } : {}),
        ...(updatedMetadata.portfolioUrl !== undefined
          ? { portfolioUrl: updatedMetadata.portfolioUrl }
          : {}),
      });
      await refreshProfile();
      invalidateWorkspace();
      clearProfileInlineEdit();
      toast.success("Profile updated successfully");
    } catch (error) {
      console.error("Error updating user:", error);
      toast.error("Update failed, please try again");
    }
  };

  useEffect(() => {
    if (preferences?.success) {
      setAllowMatching(preferences.allowMatching ?? true);
      setAllowTaskAssignment(preferences.allowTaskAssignment ?? true);
      setAllowGroupEvaluation(preferences.allowGroupEvaluation ?? true);
    }
  }, [preferences]);

  const handleMatchingPreferenceChange = (checked: boolean) => {
    setAllowMatching(checked);
    updateUserMatchingPreference(checked)
      .then((result) => {
        if (result.success) {
          toast.success(checked ? "Admin matching enabled" : "Admin matching disabled");
        } else {
          toast.error("Update failed");
          setAllowMatching(!checked);
        }
      })
      .catch((error) => {
        toast.error("Update failed: " + error.message);
        setAllowMatching(!checked);
      });
  };

  const changeIndividualPreference = async (
    key: "allowTaskAssignment" | "allowGroupEvaluation",
    checked: boolean
  ) => {
    const setter = key === "allowTaskAssignment" ? setAllowTaskAssignment : setAllowGroupEvaluation;
    setter(checked);
    try {
      const result = await updateUserParticipationPreferences({ [key]: checked });
      if (!result.success) throw new Error(result.message);
      toast.success("Preference saved");
    } catch (error) {
      setter(!checked);
      toast.error(error instanceof Error ? error.message : "Update failed");
    }
  };
  const handleTaskAssignmentPreferenceChange = (checked: boolean) =>
    void changeIndividualPreference("allowTaskAssignment", checked);
  const handleGroupEvaluationPreferenceChange = (checked: boolean) =>
    void changeIndividualPreference("allowGroupEvaluation", checked);

  const handleAllAdminParticipation = async (enabled: boolean) => {
    if (matchingLoading || adminBulkLoading) return;
    const prevMatching = allowMatching;
    const prevTask = allowTaskAssignment;
    const prevEval = allowGroupEvaluation;
    setAllowMatching(enabled);
    setAllowTaskAssignment(enabled);
    setAllowGroupEvaluation(enabled);
    setAdminBulkLoading(true);
    try {
      const result = await updateUserParticipationPreferences({
        allowMatching: enabled,
        allowTaskAssignment: enabled,
        allowGroupEvaluation: enabled,
      });
      if (!result.success) {
        setAllowMatching(prevMatching);
        setAllowTaskAssignment(prevTask);
        setAllowGroupEvaluation(prevEval);
        toast.error("Update failed");
        return;
      }
      toast.success(
        enabled ? "All participation options enabled" : "All participation options disabled"
      );
    } catch (error) {
      setAllowMatching(prevMatching);
      setAllowTaskAssignment(prevTask);
      setAllowGroupEvaluation(prevEval);
      toast.error("Update failed: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setAdminBulkLoading(false);
    }
  };

  const handleAvatarFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !user) return;
      if (!file.type.startsWith("image/")) {
        toast.error("Please choose an image file.");
        return;
      }
      if (file.size > AVATAR_MAX_BYTES) {
        toast.error("Image must be 10MB or smaller.");
        return;
      }
      setAvatarUploading(true);
      try {
        await updateUserAvatar(await prepareAvatar(file));
        await refreshProfile();
        invalidateWorkspace();
        toast.success("Profile photo updated");
      } catch (error) {
        console.error("Profile photo upload failed:", error);
        toast.error("Could not update photo. Please try again.");
      } finally {
        setAvatarUploading(false);
      }
    },
    [user, refreshProfile]
  );

  const handleRemoveAvatar = useCallback(async () => {
    if (!user) return;
    setAvatarUploading(true);
    try {
      await updateUserAvatar(null);
      await refreshProfile();
      invalidateWorkspace();
      toast.success("Profile photo removed");
    } catch (error) {
      console.error("remove profile image failed:", error);
      toast.error("Could not remove photo. Please try again.");
    } finally {
      setAvatarUploading(false);
    }
  }, [user, refreshProfile]);

  const openAvatarPicker = useCallback(() => {
    avatarFileInputRef.current?.click();
  }, []);

  if (!user || adminCheckLoading) {
    return (
      <div
        className="flex min-h-[320px] flex-col items-center justify-center gap-3 px-4 text-sm text-muted-foreground"
        role="status"
      >
        <div
          className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-brand"
          aria-hidden
        />
        {!user ? "Getting user information…" : "Checking permissions…"}
      </div>
    );
  }

  const fieldLabel = "text-sm font-medium text-foreground";
  const profileRow =
    "grid items-center gap-2 py-4 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:gap-4";
  const tabClass =
    "flex min-h-10 flex-1 justify-center gap-2 rounded-md px-3 py-2 text-sm transition-colors !shadow-none hover:bg-muted hover:text-foreground data-[state=active]:bg-sidebar-accent data-[state=active]:text-sidebar-accent-foreground lg:justify-start";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <input
        ref={avatarFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarFileChange}
      />

      <header className="mb-6">
        <h1 className="font-app-display text-2xl text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your account and preferences.</p>
      </header>

      <Tabs
        value={tab}
        onValueChange={setTab}
        className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-8"
      >
        <TabsList className="flex h-auto w-full flex-shrink-0 flex-wrap gap-1 bg-transparent p-0 lg:w-44 lg:flex-col lg:items-stretch">
          <TabsTrigger value="profile" className={tabClass}>
            <User className="h-4 w-4 opacity-70" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="preferences" className={tabClass}>
            <Sparkles className="h-4 w-4 opacity-70" />
            Preferences
          </TabsTrigger>
          <TabsTrigger value="avatar" className={tabClass}>
            <Sparkles className="h-4 w-4 opacity-70" /> Avatar
          </TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="admin" className={tabClass}>
              <Shield className="h-4 w-4 opacity-70" />
              Admin
            </TabsTrigger>
          )}
        </TabsList>

        <div className="min-w-0 flex-1">
          <TabsContent value="avatar" className="mt-0">
            <MascotSettings />
          </TabsContent>
          <TabsContent value="profile" className="mt-0 space-y-5">
            <Card>
              <CardHeader className="border-b border-border px-5 py-5 sm:px-6">
                <CardTitle className="text-lg font-semibold tracking-tight">
                  Personal profile
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-0 pt-0 sm:px-6">
                <div className={profileRow}>
                  <span className={fieldLabel}>Profile photo</span>
                  <div className="flex flex-wrap items-center gap-3">
                    <Avatar className="h-14 w-14">
                      <AvatarImage
                        src={user.image || ""}
                        alt={user.name || "User avatar"}
                        className="object-cover"
                      />
                      <AvatarFallback className="bg-muted text-lg font-semibold text-muted-foreground">
                        {(user.name?.charAt(0) || user.email?.charAt(0) || "U").toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={avatarUploading}
                        onClick={openAvatarPicker}
                      >
                        {avatarUploading ? "Uploading…" : "Change photo"}
                      </Button>
                      {user.image && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={avatarUploading}
                          onClick={handleRemoveAvatar}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
                <form
                  onSubmit={handleProfileSubmit(onProfileSubmit)}
                  className="divide-y divide-border border-t border-border"
                >
                  <div className={profileRow}>
                    <Label
                      htmlFor={profileEditField === "name" ? "settings-display-name" : undefined}
                      className={fieldLabel}
                    >
                      Name
                    </Label>
                    <div className="min-w-0">
                      {profileEditField === "name" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            id="settings-display-name"
                            autoComplete="name"
                            placeholder="Your name"
                            disabled={profileSubmitting}
                            className="h-9 min-w-0 flex-1 basis-40"
                            {...displayNameInputProps}
                            ref={(el) => {
                              rhfDisplayNameRef(el);
                              nameInputRef.current = el;
                            }}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={profileSubmitting}
                            onClick={cancelProfileInlineEdit}
                          >
                            Cancel
                          </Button>
                          <Button type="submit" size="sm" disabled={profileSubmitting}>
                            {profileSubmitting ? "Saving…" : "Save"}
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <p className="min-w-0 break-words text-sm text-foreground">
                            {displayNameWatch?.trim() || "Not set"}
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="shrink-0 text-muted-foreground"
                            disabled={profileEditField !== null}
                            onClick={() => setProfileEditField("name")}
                            aria-label="Edit name"
                          >
                            <Pencil /> Edit
                          </Button>
                        </div>
                      )}
                      {profileEditField === "name" && profileErrors.displayName && (
                        <p className="mt-2 text-sm text-destructive">
                          {profileErrors.displayName.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className={profileRow}>
                    <span className={fieldLabel}>Email</span>
                    <p className="min-w-0 break-words text-sm text-foreground">
                      {user.email || "Not set"}
                    </p>
                  </div>
                  <div className={profileRow}>
                    <span className={fieldLabel}>Account status</span>
                    <div>
                      <Badge
                        variant="secondary"
                        className="border border-emerald-500/20 bg-emerald-500/10 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                      >
                        Verified
                      </Badge>
                    </div>
                  </div>
                  <div className={profileRow}>
                    <Label
                      htmlFor={
                        profileEditField === "portfolio" ? "settings-portfolio-url" : undefined
                      }
                      className={fieldLabel}
                    >
                      Portfolio page
                    </Label>
                    <div className="min-w-0">
                      {profileEditField === "portfolio" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            id="settings-portfolio-url"
                            autoFocus
                            type="text"
                            inputMode="url"
                            autoComplete="url"
                            placeholder="linkedin.com/in/your-name"
                            disabled={profileSubmitting}
                            className="h-9 min-w-0 flex-1 basis-40"
                            {...register("portfolioUrl", {
                              validate: (value) => {
                                try {
                                  normalizePortfolioUrl(value);
                                  return true;
                                } catch {
                                  return "Enter a valid link";
                                }
                              },
                            })}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={profileSubmitting}
                            onClick={cancelProfileInlineEdit}
                          >
                            Cancel
                          </Button>
                          <Button type="submit" size="sm" disabled={profileSubmitting}>
                            {profileSubmitting ? "Saving…" : "Save"}
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <p
                            className={
                              watch("portfolioUrl")?.trim()
                                ? "min-w-0 break-all text-sm text-foreground"
                                : "text-sm text-muted-foreground"
                            }
                          >
                            {watch("portfolioUrl")?.trim() || "Not set"}
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="shrink-0 text-muted-foreground"
                            disabled={profileEditField !== null}
                            onClick={() => setProfileEditField("portfolio")}
                            aria-label="Edit portfolio page"
                          >
                            <Pencil /> Edit
                          </Button>
                        </div>
                      )}
                      {profileEditField === "portfolio" && profileErrors.portfolioUrl && (
                        <p className="mt-2 text-sm text-destructive">
                          {profileErrors.portfolioUrl.message}
                        </p>
                      )}
                    </div>
                  </div>
                  {DEMO_SELECT_FIELDS.map(({ key, label, options, inputId }) => {
                    const isOpen = profileEditField === key;
                    const value = watch(key);
                    return (
                      <div key={key} className={profileRow}>
                        <Label htmlFor={isOpen ? inputId : undefined} className={fieldLabel}>
                          {label}
                        </Label>
                        <div className="min-w-0">
                          {isOpen ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <Select
                                value={value || undefined}
                                disabled={profileSubmitting}
                                onValueChange={(v) =>
                                  setProfileValue(key, v, { shouldDirty: true })
                                }
                              >
                                <SelectTrigger
                                  id={inputId}
                                  className="h-9 min-w-0 flex-1 basis-40 bg-background"
                                >
                                  <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
                                </SelectTrigger>
                                <SelectContent>
                                  {options.map((opt) => (
                                    <SelectItem key={opt} value={opt}>
                                      {opt}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={profileSubmitting}
                                onClick={cancelProfileInlineEdit}
                              >
                                Cancel
                              </Button>
                              <Button type="submit" size="sm" disabled={profileSubmitting}>
                                {profileSubmitting ? "Saving…" : "Save"}
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-3">
                              <p
                                className={
                                  value?.trim()
                                    ? "min-w-0 break-words text-sm text-foreground"
                                    : "text-sm text-muted-foreground"
                                }
                              >
                                {value?.trim() || "Not set"}
                              </p>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="shrink-0 text-muted-foreground"
                                disabled={profileEditField !== null}
                                onClick={() => setProfileEditField(key)}
                                aria-label={`Edit ${label.toLowerCase()}`}
                              >
                                <Pencil /> Edit
                              </Button>
                            </div>
                          )}
                          {isOpen && profileErrors[key] && (
                            <p className="mt-2 text-sm text-destructive">
                              {profileErrors[key]?.message}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </form>
              </CardContent>
            </Card>
            <RecoveryCodeSettings />
          </TabsContent>

          <TabsContent value="preferences" className="mt-0 space-y-5">
            <WorkspacePreferenceSettings />
          </TabsContent>

          {isAdmin && (
            <TabsContent value="admin" className="mt-0 space-y-5">
              <Card>
                <CardHeader className="border-b border-border px-5 py-5 sm:px-6">
                  <CardTitle className="text-lg font-semibold tracking-tight">
                    Admin participation
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-5 pb-0 pt-0 sm:px-6">
                  <div className="divide-y divide-border">
                    <div className="flex items-start justify-between gap-4 py-4 sm:items-center">
                      <div className="min-w-0">
                        <Label
                          htmlFor="admin-all-switch"
                          className="cursor-pointer text-sm font-medium text-foreground"
                        >
                          All participation options
                        </Label>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          Turn every switch below on or off at once.
                        </p>
                      </div>
                      <Switch
                        id="admin-all-switch"
                        checked={allowMatching && allowTaskAssignment && allowGroupEvaluation}
                        onCheckedChange={(checked) => void handleAllAdminParticipation(checked)}
                        disabled={matchingLoading || adminBulkLoading}
                        className="shrink-0"
                      />
                    </div>
                    <div className="flex items-start justify-between gap-4 py-4 sm:items-center">
                      <div className="min-w-0">
                        <Label
                          htmlFor="matching-switch"
                          className="cursor-pointer text-sm font-medium text-foreground"
                        >
                          Include admin in matching
                        </Label>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {allowMatching
                            ? "Counted in team matching."
                            : "Not included in matching."}
                        </p>
                      </div>
                      <Switch
                        id="matching-switch"
                        checked={allowMatching}
                        onCheckedChange={handleMatchingPreferenceChange}
                        disabled={matchingLoading || adminBulkLoading}
                        className="shrink-0"
                      />
                    </div>
                    <div className="flex items-start justify-between gap-4 py-4 sm:items-center">
                      <div className="min-w-0">
                        <Label
                          htmlFor="task-assignment-switch"
                          className="cursor-pointer text-sm font-medium text-foreground"
                        >
                          Include admin in task generation
                        </Label>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {allowTaskAssignment
                            ? "Eligible for auto-assigned tasks."
                            : "Excluded from auto-assignment."}
                        </p>
                      </div>
                      <Switch
                        id="task-assignment-switch"
                        checked={allowTaskAssignment}
                        onCheckedChange={handleTaskAssignmentPreferenceChange}
                        disabled={adminBulkLoading}
                        className="shrink-0"
                      />
                    </div>
                    <div className="flex items-start justify-between gap-4 py-4 sm:items-center">
                      <div className="min-w-0">
                        <Label
                          htmlFor="evaluation-switch"
                          className="cursor-pointer text-sm font-medium text-foreground"
                        >
                          Include admin in compatibility report
                        </Label>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {allowGroupEvaluation
                            ? "Included in compatibility and performance reports."
                            : "Excluded from those reports."}
                        </p>
                      </div>
                      <Switch
                        id="evaluation-switch"
                        checked={allowGroupEvaluation}
                        onCheckedChange={handleGroupEvaluationPreferenceChange}
                        disabled={adminBulkLoading}
                        className="shrink-0"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </div>
      </Tabs>
    </div>
  );
}

export default SettingPage;
