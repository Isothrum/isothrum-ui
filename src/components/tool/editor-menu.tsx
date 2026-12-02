"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { Check, CopyPlus, FolderOpen, Info, Languages, LayoutTemplate, Link2, LogIn, LogOut, Maximize, Menu, Moon, Newspaper, Palette, Save, Sun, Trash2, FileUp } from "lucide-react";
import { useAuthClient } from "@/lib/auth";
import { LOCALES, localeNames } from "@/lib/i18n";
import { EXAMPLES } from "@/lib/tool/examples";
import { cn } from "@/lib/utils";
import { DESIGNS, type Design, type Draft } from "@/lib/tool/model";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useText } from "./text";

/** Signed in: saving to and opening from the user's projects. */
interface ProjectActions {
  onSave: () => void;
  onSaveAs: () => void;
  onOpen: () => void;
}

interface EditorMenuProps {
  lang: string;
  onExample: (make: () => Draft) => void;
  /** Draws a Compose file picked from the computer. */
  onCompose: (file: File) => void;
  onShare: () => void;
  design: Design;
  onDesign: (d: Design) => void;
  accounts: boolean;
  /** In the desktop app: no links to the website's pages (About, Blog). */
  desktop: boolean;
  projects: ProjectActions | null;
  onClear: () => void;
  onFit: () => void;
  canClear: boolean;
}

/** Asks for a Compose file and hands it over. */
function pickCompose(then: (file: File) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".yml,.yaml";
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) then(file);
  };
  input.click();
}

/** Reports whether someone is signed in (mounted only where accounts exist). */
export function SessionWatch({ onChange }: { onChange: (signedIn: boolean) => void }) {
  const authClient = useAuthClient();
  const { data } = authClient.useSession();
  useEffect(() => {
    onChange(!!data);
  }, [data, onChange]);
  return null;
}

/** Signed in through Cyber Auth, or the way to sign in (the editor works without an account). */
function AccountItems() {
  const t = useText().account;
  const authClient = useAuthClient();
  const { data, isPending } = authClient.useSession();
  if (isPending) return null;
  const back = window.location.pathname;
  return (
    <>
      <DropdownMenuSeparator />
      {data ? (
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal text-muted-foreground">{t.signedInAs(data.user.name || data.user.email)}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => void authClient.signOut()}>
            <LogOut /> {t.signOut}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      ) : (
        <DropdownMenuItem onClick={() => void authClient.signIn.oauth2({ providerId: "cyber-auth", callbackURL: back, errorCallbackURL: back })}>
          <LogIn /> {t.signIn}
        </DropdownMenuItem>
      )}
    </>
  );
}

/** Saving to and opening from the user's projects. */
function ProjectItems({ projects }: Readonly<{ projects: ProjectActions }>) {
  const tp = useText().projects;
  return (
    <>
      <DropdownMenuItem onClick={projects.onSave}>
        <Save /> {tp.save}
        <DropdownMenuShortcut>⌘S</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={projects.onSaveAs}>
        <CopyPlus /> {tp.saveAs}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={projects.onOpen}>
        <FolderOpen /> {tp.openList}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}

/** The light or dark theme, and the canvas's look. */
function LookItems({ design, onDesign }: Readonly<Pick<EditorMenuProps, "design" | "onDesign">>) {
  const t = useText().menu;
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <>
      <DropdownMenuItem onClick={() => { setTheme(dark ? "light" : "dark"); }}>
        {dark ? <Sun /> : <Moon />} {dark ? t.light : t.dark}
      </DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Palette /> {t.style}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          {DESIGNS.map((d) => (
            <DropdownMenuItem key={d} onClick={() => { onDesign(d); }}>
              {d === design ? <Check /> : <span className="size-4" />} {t.styles[d]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </>
  );
}

/** Where the desktop app keeps the language chosen in its menu (its page reads it when it opens). */
export const DESKTOP_LANGUAGE_KEY = "isothrum.language";

/** Desktop app: there are no pages per language, so the choice is kept and the editor opened again in it. */
function chooseDesktopLanguage(lang: string) {
  try {
    window.localStorage.setItem(DESKTOP_LANGUAGE_KEY, lang);
  } catch {
    // No storage here: the editor stays in the system's language.
  }
  window.location.reload();
}

/** The editor in another language, and the site's pages about it. */
function SiteItems({ lang, accounts, desktop }: Readonly<Pick<EditorMenuProps, "lang" | "accounts" | "desktop">>) {
  const t = useText().menu;
  return (
    <>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Languages /> {t.language}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          {LOCALES.map((l) => (
            <DropdownMenuItem key={l} disabled={l === lang} render={desktop ? undefined : <a href={`/${l}`} />} onClick={desktop ? () => { chooseDesktopLanguage(l); } : undefined}>
              {localeNames[l]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      {accounts && <AccountItems />}
      {!desktop && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<a href={`/${lang}/about`} />}>
            <Info /> {t.about}
          </DropdownMenuItem>
          <DropdownMenuItem render={<a href={`/${lang}/blog`} />}>
            <Newspaper /> {t.blog}
          </DropdownMenuItem>
        </>
      )}
    </>
  );
}

/** The examples, by level: from one container to VMs on two LANs. */
function ExampleItems({ onExample }: Readonly<Pick<EditorMenuProps, "onExample">>) {
  const t = useText().menu;
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <LayoutTemplate /> {t.examples}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-80 p-1.5">
        {EXAMPLES.map((ex, i) => (
          <DropdownMenuItem key={ex.id} className="items-start gap-3 rounded-lg px-2 py-2" onClick={() => { onExample(ex.make); }}>
            <span
              aria-hidden
              className={cn(
                "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full font-heading text-sm font-semibold",
                ex.runs === "vm" ? "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300" : "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
              )}
            >
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex items-baseline gap-2">
                <span className="font-heading text-sm font-semibold" aria-label={t.level(i + 1, t.levels[ex.id])}>
                  {t.levels[ex.id]}
                </span>
                <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{t.levelRuns[ex.runs]}</span>
              </span>
              <span className="text-xs text-muted-foreground">{t.levelHints[ex.id]}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

/** The editor's menu (top left): examples, projects, files, the look, the language. */
export function EditorMenu(p: Readonly<EditorMenuProps>) {
  const t = useText().menu;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={t.menu} className="grid size-9 place-items-center rounded-lg border bg-popover shadow-sm hover:bg-muted">
        <Menu className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <ExampleItems onExample={p.onExample} />
        <DropdownMenuItem onClick={() => { pickCompose(p.onCompose); }}>
          <FileUp /> {t.compose}
        </DropdownMenuItem>
        {p.projects && <ProjectItems projects={p.projects} />}
        <DropdownMenuItem onClick={p.onShare} disabled={!p.canClear}>
          <Link2 /> {t.share}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={p.onFit}>
          <Maximize /> {t.fit}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={p.onClear} disabled={!p.canClear}>
          <Trash2 /> {t.clear}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <LookItems design={p.design} onDesign={p.onDesign} />
        <SiteItems lang={p.lang} accounts={p.accounts} desktop={p.desktop} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
