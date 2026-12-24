import { type PluginScreenProps, type ProjectRef, useProject, useProjects, useTranslation } from "@getpaseo/plugin/client";
import { Icon, Loading, ProjectIcon, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { nameOf } from "../shared/palette";
import { spread } from "../shared/spread";
import { AskDialog, type AskableHost } from "./ask-dialog";
import { Button } from "./button";
import { Editor } from "./editor";
import { colorsIn, emojiQuery } from "./emoji-list";
import { errorText } from "./error-text";
import { DrawnBy, IconImage } from "./icon-image";
import { messages } from "./messages";
import {
  type Change,
  type HostProject,
  type IconHost,
  keyOf,
  shownBackground,
  useChangeIcons,
  useIconHosts,
} from "./use-icons";
import { APP_DRAWS } from "./web";

const FILTER_FROM = 10;
/** The plugin on another host needs a moment to start. */
const MISSING_AFTER_MS = 3000;

type Theme = PluginScreenProps["theme"];
type Layout = PluginScreenProps["layout"];

/** Phones can only change icons on hosts that draw them. */
const canDraw = ({ calls }: IconHost) => calls !== undefined && (calls.draws || APP_DRAWS);

export function ProjectIconsScreen({ theme, layout }: PluginScreenProps) {
  const { t } = useTranslation(messages);
  const toast = useToast();
  const queries = useQueryClient();
  const { hosts, sidebar, sidebarFor } = useIconHosts();
  const { change, isBusy } = useChangeIcons(hosts);
  const [filter, setFilter] = useState("");
  const [editedKey, setEditedKey] = useState<string | null>(null);
  const [isAsking, setAsking] = useState(false);
  /** The projects of the last change to several, for undoing it as a whole. */
  const [lastBatch, setLastBatch] = useState<string[]>([]);

  const ready = hosts.filter((host): host is AskableHost => host.state === "ready" && host.projects.length > 0);
  const projects = ready.flatMap((host) => host.projects);
  const changeable = ready.filter(canDraw).flatMap((host) => host.projects);
  const without = changeable.filter(({ icon }) => icon === "letter");
  const made = changeable.filter(({ look }) => look);
  const undoable = projects.filter((project) => project.canUndo && lastBatch.includes(keyOf(project)));
  const isWorking = ready.some(({ id }) => isBusy(id));
  const needle = filter.trim().normalize("NFC").toLowerCase();
  const edited = projects.find((project) => keyOf(project) === editedKey);
  const editedHost = ready.find(({ id }) => id === edited?.hostId);

  const run = async (wanted: Change): Promise<boolean> => {
    const { changed, error } = await change(wanted);
    if (error) toast.error(error);
    else toast.show(t("changed", { count: changed.length }), { variant: "success" });
    setLastBatch(wanted.kind !== "undo" && changed.length > 1 ? changed : []);
    return !error;
  };
  const applySuggestions = (chosen: HostProject[]) =>
    run({ kind: "apply", items: chosen.map((project) => ({ project, look: project.suggestion.look })) });
  /** Keeps the emoji and picks all backgrounds together, so that they differ as much as possible. */
  const recolor = async () => {
    try {
      const colorsOf = colorsIn(await queries.fetchQuery(emojiQuery(ready[0].calls)));
      const placeOf = (project: HostProject) => sidebar.indexOf(keyOf(project));
      const inUse = projects.flatMap((project) => {
        const background = made.includes(project) ? null : shownBackground(project);
        return background ? { background, place: placeOf(project) } : [];
      });
      const backgrounds = spread(
        made.map((project) => ({
          colors: colorsOf(project.look!.emoji),
          hues: project.hues,
          place: placeOf(project),
        })),
        inUse,
      );
      const items = made.flatMap((project, index) => {
        const look = { emoji: project.look!.emoji, ...backgrounds[index] };
        return look.from === project.look!.from && look.to === project.look!.to ? [] : { project, look };
      });
      if (items.length === 0) toast.show(t("colorsFit"));
      else await run({ kind: "apply", items });
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.surface0 }}
      contentContainerStyle={{
        width: "100%",
        maxWidth: 760,
        alignSelf: "center",
        padding: layout.compact ? 16 : 24,
        gap: 16,
      }}
    >
      <Text style={{ color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.base ?? 14 }}>
        {t("intro")}
      </Text>
      {projects.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {without.length > 0 && (
            <Button
              theme={theme}
              primary
              label={t("applyAll", { count: without.length })}
              disabled={isWorking}
              onPress={() => void applySuggestions(without)}
            />
          )}
          {undoable.length > 0 && (
            <Button
              theme={theme}
              label={t("undoAll", { count: undoable.length })}
              disabled={isWorking}
              onPress={() => void run({ kind: "undo", projects: undoable })}
            />
          )}
          {made.length > 0 && (
            <Button
              theme={theme}
              label={t("recolor", { count: made.length })}
              disabled={isWorking}
              onPress={() => void recolor()}
            />
          )}
          <Button theme={theme} label={t("askAi")} onPress={() => setAsking(true)} />
        </View>
      )}
      {sidebar.length >= FILTER_FROM && (
        <TextInput
          accessibilityLabel={t("filter")}
          placeholder={t("filter")}
          placeholderTextColor={theme.colors.foregroundMuted}
          value={filter}
          onChangeText={setFilter}
          autoCorrect={false}
          style={{
            height: 36,
            paddingHorizontal: 12,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface1,
            color: theme.colors.foreground,
            fontSize: theme.fontSize?.base ?? 14,
          }}
        />
      )}
      {hosts.map((host) => (
        <View key={host.id} style={{ gap: 8 }}>
          {hosts.length > 1 && (
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={{ color: theme.colors.foreground, fontSize: theme.fontSize?.base ?? 14, fontWeight: "600" }}
            >
              {host.label}
            </Text>
          )}
          <HostSection
            theme={theme}
            layout={layout}
            host={host}
            needle={needle}
            busy={isBusy(host.id)}
            onEdit={(project) => setEditedKey(keyOf(project))}
            onApply={(project) => void applySuggestions([project])}
          />
        </View>
      ))}
      {edited && editedHost && (
        <DrawnBy calls={editedHost.calls}>
          <Editor
            key={editedKey}
            theme={theme}
            layout={layout}
            project={edited}
            calls={editedHost.calls}
            used={
              new Set(
                projects.flatMap((project) => {
                  const background = project !== edited && shownBackground(project);
                  return background ? nameOf(background) : [];
                }),
              )
            }
            canDraw={canDraw(editedHost)}
            busy={isBusy(editedHost.id)}
            onChange={run}
            onClose={() => setEditedKey(null)}
          />
        </DrawnBy>
      )}
      {isAsking && ready.length > 0 && (
        <AskDialog theme={theme} hosts={ready} sidebarFor={sidebarFor} onClose={() => setAsking(false)} />
      )}
    </ScrollView>
  );
}

const STATES = { letter: "stateLetter", logo: "stateLogo", custom: "stateCustom" } as const;

/** The projects of one host, or why there are none. */
function HostSection({
  theme,
  layout,
  host,
  needle,
  busy,
  onEdit,
  onApply,
}: {
  theme: Theme;
  layout: Layout;
  host: IconHost;
  needle: string;
  busy: boolean;
  onEdit(project: HostProject): void;
  onApply(project: HostProject): void;
}) {
  const { t } = useTranslation(messages);
  const refs = new Map(useProjects({ hosts: [host.id] }).map((ref) => [ref.id, ref]));
  const note = (text: string, color: string = theme.colors.foregroundMuted) => (
    <Text style={{ color, fontSize: theme.fontSize?.base ?? 14 }}>{text}</Text>
  );
  if (host.state === "offline") return note(t("hostOffline"));
  if (host.state === "missing") {
    return <MissingHost theme={theme} layout={layout} host={host} needle={needle} />;
  }
  if (host.state === "loading") return <Loading />;
  if (host.state === "failed") {
    return (
      <View style={{ alignItems: "flex-start", gap: 8 }}>
        {note(host.error, theme.colors.statusDanger)}
        <Button theme={theme} label={t("retry")} onPress={host.retry} />
      </View>
    );
  }
  if (host.projects.length === 0) return note(t("empty"));

  const reason = ({ suggestion }: HostProject) => {
    if (suggestion.source === "ai") return t("fromAi");
    return suggestion.matched ? t("fits", { word: suggestion.matched }) : t("neutral");
  };
  const shown = host.projects.filter(({ name, folder }) =>
    `${name}\n${folder}`.normalize("NFC").toLowerCase().includes(needle),
  );
  return (
    <DrawnBy calls={host.calls!}>
      {!canDraw(host) && note(t("cannotDraw"), theme.colors.statusWarning)}
      {shown.length === 0 && note(t("noProjects"))}
      {shown.length > 0 && (
        <Card theme={theme}>
          {shown.map((project, index) => (
            <Pressable
              key={project.id}
              accessibilityRole="button"
              accessibilityLabel={t("edit", { name: project.name })}
              onPress={() => onEdit(project)}
              style={({ pressed }) => ({
                ...rowStyle(theme, layout, index),
                backgroundColor: pressed ? theme.colors.surface2 : undefined,
              })}
            >
              <CurrentIcon project={refs.get(project.id)} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text
                  numberOfLines={1}
                  style={{ color: theme.colors.foreground, fontSize: theme.fontSize?.base ?? 14 }}
                >
                  {project.name}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.sm ?? 12 }}
                >
                  {t(project.look ? "stateMade" : STATES[project.icon])}
                  {!project.look && ` · ${reason(project)}`}
                </Text>
              </View>
              {project.look ? (
                <Icon name="ChevronRight" size={16} color={theme.colors.foregroundMuted} />
              ) : (
                <>
                  <IconImage look={project.suggestion.look} size={36} label={t("suggestion")} />
                  <Button
                    theme={theme}
                    label={t("apply")}
                    accessibilityLabel={`${t("apply")}: ${project.name}`}
                    disabled={!canDraw(host) || busy}
                    onPress={() => onApply(project)}
                  />
                </>
              )}
            </Pressable>
          ))}
        </Card>
      )}
    </DrawnBy>
  );
}

/** Without the plugin on the host, Paseo lets nobody change its icons from here. */
function MissingHost({
  theme,
  layout,
  host,
  needle,
}: {
  theme: Theme;
  layout: Layout;
  host: IconHost;
  needle: string;
}) {
  const { t } = useTranslation(messages);
  const [isLate, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), MISSING_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const refs = useProjects({
    hosts: [host.id],
    where: ({ displayName }) => displayName.normalize("NFC").toLowerCase().includes(needle),
    orderBy: (a, b) => a.displayName.localeCompare(b.displayName),
  });
  return (
    <>
      {isLate && (
        <Text style={{ color: theme.colors.statusWarning, fontSize: theme.fontSize?.base ?? 14 }}>
          {t("hostMissing", { host: host.label })}
        </Text>
      )}
      {refs.length > 0 && (
        <Card theme={theme}>
          {refs.map((ref, index) => (
            <View key={ref.id} style={rowStyle(theme, layout, index)}>
              <CurrentIcon project={ref} />
              <ProjectName theme={theme} project={ref} />
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

function ProjectName({ theme, project }: { theme: Theme; project: ProjectRef }) {
  const name = useProject(project, ({ displayName }) => displayName);
  return (
    <Text
      numberOfLines={1}
      style={{ flex: 1, color: theme.colors.foreground, fontSize: theme.fontSize?.base ?? 14 }}
    >
      {name}
    </Text>
  );
}

function CurrentIcon({ project }: { project: ProjectRef | undefined }) {
  // The app learns about a new project a moment later than the host.
  return project ? <ProjectIcon project={project} size={36} /> : <View style={{ width: 36, height: 36 }} />;
}

function Card({ theme, children }: { theme: Theme; children: ReactNode }) {
  return (
    <View
      style={{
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        overflow: "hidden",
      }}
    >
      {children}
    </View>
  );
}

const rowStyle = (theme: Theme, layout: Layout, index: number) =>
  ({
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: layout.compact ? 12 : 16,
    borderTopWidth: index === 0 ? 0 : 1,
    borderTopColor: theme.colors.border,
  }) as const;
