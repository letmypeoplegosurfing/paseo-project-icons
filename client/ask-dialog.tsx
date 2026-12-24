import type { PluginTheme } from "@getpaseo/plugin";
import { useSettings, useTranslation } from "@getpaseo/plugin/client";
import { Modal, SettingsCard, SettingsSelect, useToast } from "@getpaseo/plugin/client/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { iconSettings } from "../shared/settings";
import { ask } from "./ask";
import { Button } from "./button";
import { errorText } from "./error-text";
import type { HostCalls } from "./hosts";
import { messages } from "./messages";
import { type IconHost, type IconHosts, projectsKey } from "./use-icons";

const MAX_PROJECTS = 100;

/** The models that Paseo offers on a host, as `provider/model`. */
function useModels(hostId: string, { paseo }: HostCalls) {
  return useQuery({
    queryKey: ["models", hostId],
    queryFn: async () => {
      const { entries } = await paseo.providers.waitForReady();
      return entries
        .filter(({ status, enabled }) => status === "ready" && enabled)
        .flatMap(({ provider, label, models = [], shownModels }) =>
          models
            .filter(({ id, isSelectable }) => isSelectable !== false && (shownModels?.includes(id) ?? true))
            .map((model) => ({
              value: `${provider}/${model.id}`,
              label: `${label ?? provider}: ${model.label}`,
            })),
        );
    },
  });
}

export type AskableHost = IconHost & { calls: HostCalls };

/** Asks an AI model for better suggestions, after saying what it gets to see. */
export function AskDialog({
  theme,
  hosts,
  sidebarFor,
  onClose,
}: Pick<IconHosts, "sidebarFor"> & {
  theme: PluginTheme;
  /** Hosts with projects. Never empty. */
  hosts: AskableHost[];
  onClose(): void;
}) {
  const { t } = useTranslation(messages);
  const toast = useToast();
  const queries = useQueryClient();
  const settings = useSettings(iconSettings);
  const [hostId, setHostId] = useState("");
  const host = hosts.find(({ id }) => id === hostId) ?? hosts[0];
  const models = useModels(host.id, host.calls);
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const request = useRef<AbortController | null>(null);
  // Closing the dialog also stops the model.
  useEffect(() => () => request.current?.abort(), []);

  const without = host.projects.filter(({ icon }) => icon === "letter");
  const asked = (without.length > 0 ? without : host.projects).slice(0, MAX_PROJECTS).map(({ id }) => id);
  const options = models.data ?? [];
  const saved = settings.status === "ready" ? settings.values.model : "";
  const model = [chosen, saved, options[0]?.value].find((value) =>
    options.some((option) => option.value === value),
  );

  const start = async () => {
    if (!model) return;
    if (settings.status === "ready" && model !== saved) {
      void settings.save({ ...settings.values, model }, settings.revision);
    }
    setError(null);
    setIsAsking(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      const question = { projectIds: asked, model, sidebar: sidebarFor(host.id) };
      const count = await ask(host.calls, question, controller.signal);
      if (controller.signal.aborted) return;
      void queries.invalidateQueries({ queryKey: projectsKey(host.id) });
      toast.show(t("asked", { count }), { variant: "success" });
      onClose();
    } catch (reason) {
      if (controller.signal.aborted) return;
      setError(errorText(reason));
      setIsAsking(false);
    }
  };

  const text = { color: theme.colors.foreground, fontSize: theme.fontSize?.base ?? 14, lineHeight: 20 };
  return (
    <Modal title={t("askAi")} open onOpenChange={(open) => !open && onClose()}>
      <Modal.Content>
        <Text style={text}>{t("askIntro", { count: asked.length })}</Text>
        <Text style={{ ...text, color: theme.colors.foregroundMuted }}>{t("askSends")}</Text>
        {hosts.length > 1 && (
          <SettingsCard>
            <SettingsSelect
              label={t("host")}
              value={host.id}
              options={hosts.map(({ id, label }) => ({ value: id, label }))}
              onValueChange={setHostId}
              disabled={isAsking}
            />
          </SettingsCard>
        )}
        {models.isPending ? (
          <Text style={{ ...text, color: theme.colors.foregroundMuted }}>{t("loadingModels")}</Text>
        ) : model ? (
          <SettingsCard>
            <SettingsSelect
              label={t("model")}
              value={model}
              options={options}
              onValueChange={setChosen}
              disabled={isAsking}
            />
          </SettingsCard>
        ) : (
          <Text style={{ ...text, color: theme.colors.statusWarning }}>
            {models.error?.message ?? t("noModels")}
          </Text>
        )}
        {error && <Text style={{ ...text, color: theme.colors.statusDanger }}>{error}</Text>}
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
          <Button theme={theme} label={t("cancel")} onPress={onClose} />
          <Button
            theme={theme}
            primary
            label={isAsking ? t("asking") : t("ask")}
            disabled={!model || isAsking}
            onPress={() => void start()}
          />
        </View>
      </Modal.Content>
    </Modal>
  );
}
