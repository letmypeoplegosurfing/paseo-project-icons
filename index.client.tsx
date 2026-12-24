import type { PluginClientContext, PluginSurfaceProps } from "@getpaseo/plugin/client";
import { Guide, guideMessages } from "./client/guide";
import { shareCalls } from "./client/hosts";
import { messages } from "./client/messages";
import { ProjectIconsScreen } from "./client/screen";
import { SettingsScreen } from "./client/settings-screen";
import { watchForNewProjects } from "./client/watch-new-projects";

const SCREEN = "projects";

export default function contribute(client: PluginClientContext) {
  client.addScreen({
    id: SCREEN,
    title: messages.message("title"),
    Component: ProjectIconsScreen,
  });
  client.addSettingsScreen({
    id: "settings",
    title: messages.message("title"),
    icon: "Smile",
    Component: (props: PluginSurfaceProps) => (
      <SettingsScreen {...props} onOpen={() => client.openScreen({ screenId: SCREEN })} />
    ),
  });
  client.addSettingsScreen({
    id: "guide",
    title: guideMessages.message("guide"),
    icon: "BookOpen",
    Component: Guide,
  });
  client.addCommandCenterItem({
    id: "open",
    title: messages.message("title"),
    icon: "Smile",
    context: "global",
    keywords: ["project", "icon", "emoji", "logo", "프로젝트", "아이콘", "이모지", "로고"],
    onSelect({ openScreen }) {
      openScreen({ screenId: SCREEN });
    },
  });
  const stops = [shareCalls(client), watchForNewProjects(client)];
  return () => stops.forEach((stop) => stop());
}
