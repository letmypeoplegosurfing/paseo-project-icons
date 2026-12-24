import { type PluginSurfaceProps, useRpc, useSettings, useTranslation } from "@getpaseo/plugin/client";
import { Loading, SettingsAction, SettingsCard, SettingsSwitch } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { checkRpc, hostRpc } from "../shared/contracts";
import { iconSettings } from "../shared/settings";
import { messages } from "./messages";

export function SettingsScreen({ onOpen }: PluginSurfaceProps & { onOpen(): void }) {
  const { t } = useTranslation(messages);
  const settings = useSettings(iconSettings);
  const getHost = useRpc(hostRpc);
  const host = useQuery({ queryKey: ["host"], queryFn: () => getHost({}) });
  const check = useRpc(checkRpc);
  if (settings.status === "loading") return <Loading />;
  if (settings.status !== "ready") {
    return (
      <SettingsCard>
        <SettingsAction
          label={settings.error}
          actionLabel={t("reset")}
          onPress={() => void settings.reset()}
        />
      </SettingsCard>
    );
  }
  const { values, revision, saving, saveError } = settings;
  // Without an app nobody can draw on other systems.
  const isPossible = host.data?.draws ?? true;
  const setNewProjects = async (newProjects: boolean) => {
    // The host notes which projects exist now. Those added later are the new ones.
    if (await settings.save({ ...values, newProjects }, revision)) await check({});
  };
  return (
    <SettingsCard>
      <SettingsAction
        label={t("title")}
        hint={t("intro")}
        actionLabel={t("open")}
        onPress={onOpen}
      />
      <SettingsSwitch
        label={t("newProjects")}
        hint={t(isPossible ? "newProjectsHint" : "newProjectsMac")}
        error={saveError}
        value={values.newProjects && isPossible}
        disabled={saving || !isPossible}
        onValueChange={(value) => void setNewProjects(value)}
      />
    </SettingsCard>
  );
}
