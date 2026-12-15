import { characters, getCurrentChatId, saveSettingsDebounced, this_chid } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { groups, selected_group } from '../../../group-chats.js';
import { eventSource, event_types } from '../../../events.js';
import { power_user } from '../../../power-user.js';
import { SlashCommand } from '../../../slash-commands/SlashCommand.js';
import { ARGUMENT_TYPE, SlashCommandArgument, SlashCommandNamedArgument } from '../../../slash-commands/SlashCommandArgument.js';
import { SlashCommandEnumValue } from '../../../slash-commands/SlashCommandEnumValue.js';
import { SlashCommandParser } from '../../../slash-commands/SlashCommandParser.js';
import { debounce, delay, getSortableDelay, isTrueBoolean } from '../../../utils.js';

import './lib/prism-code-editor/prism/languages/css.js';
import { highlightText } from './lib/prism-code-editor/prism/index.js';
import { createEditor } from './lib/prism-code-editor/index.js';
import { highlightBracketPairs } from './lib/prism-code-editor/extensions/matchBrackets/highlight.js';
import { matchBrackets } from './lib/prism-code-editor/extensions/matchBrackets/index.js';
import { indentGuides } from './lib/prism-code-editor/extensions/guides.js';
import { defaultCommands } from './lib/prism-code-editor/extensions/commands.js';
import { autoComplete, registerCompletions, fuzzyFilter } from './lib/prism-code-editor/extensions/autocomplete/index.js';
import { cursorPosition } from './lib/prism-code-editor/extensions/cursor.js';
import { cssCompletion } from './lib/prism-code-editor/extensions/autocomplete/css/index.js';
import { l as looseSearchPattern } from './lib/prism-code-editor/search-CRvSzFe6.js';
import { searchWidget } from './lib/prism-code-editor/extensions/search/index.js';

import { Settings } from './src/Settings.js';
import { Snippet } from './src/Snippet.js';


const NAME = new URL(import.meta.url).pathname.split('/').at(-2);
/** base URL of this extension's folder (works no matter what the folder is called) */
const BASE_URL = new URL('.', import.meta.url);

// stylesheets for the code editor's autocomplete
for (const css of ['lib/prism-code-editor/autocomplete.css', 'lib/prism-code-editor/autocomplete-icons.css', 'lib/prism-code-editor/search.css']) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL(css, BASE_URL).href;
    document.head.append(link);
}

registerCompletions(['css'], {
    sources: [cssCompletion()],
});
/**
 * @param {HTMLElement} content
 * @param {Snippet} snippet
 */
const createSnippetEditor = (content, snippet)=>{
    // saving (and re-applying CSS) on every keystroke is slow on phones: batch it
    const saveLater = debounce(()=>snippet.save(), 300);
    const search = searchWidget();
    const editor = createEditor(
        content,
        {
            value: snippet.content,
            insertSpaces: false,
            language: 'css',
            lineNumbers: true,
            readOnly: false,
            tabSize: 4,
            wordWrap: false,
            onUpdate: (value)=>{
                snippet.content = value;
                saveLater();
            },
        },
        highlightBracketPairs(),
        matchBrackets(true),
        indentGuides(),
        defaultCommands(),
        cursorPosition(),
        autoComplete({
            filter: fuzzyFilter,
            closeOnBlur: true,
            explicitOnly: false,
            preferAbove: true,
        }),
        search,
    );
    // @ts-ignore
    editor.csssSearch = search;
    fixSearchPaste(search);
    return editor;
};
/**
 * A one-line search input drops line breaks from pasted text: turn them into spaces instead.
 * @param {any} search
 */
const fixSearchPaste = (search)=>{
    const el = search?.element;
    if (!el) return;
    if (!el.csssPasteFixed) {
        // a one-line input drops line breaks from pasted text: turn them into spaces instead
        el.csssPasteFixed = true;
        for (const input of el.querySelectorAll('input')) {
            input.addEventListener('paste', (evt)=>{
                const text = evt.clipboardData?.getData('text');
                if (!text || !/[\r\n]/.test(text)) return;
                evt.preventDefault();
                document.execCommand('insertText', false, text.replace(/\s*[\r\n]+\s*/g, ' ').trim());
            });
        }
        // the replace box is multi-line: grow with its content (up to 5 lines); Enter adds a line, Ctrl+Enter replaces
        const replace = /**@type {HTMLTextAreaElement & {csssFit?:()=>void}}*/(el.querySelector('.pce-replace textarea'));
        if (replace) {
            replace.placeholder = '바꿀 내용 (여러 줄 가능)';
            replace.csssFit = ()=>{
                replace.style.height = 'auto';
                replace.style.height = `${replace.scrollHeight}px`;
            };
            replace.addEventListener('input', replace.csssFit);
            el.querySelector('.pce-expand')?.addEventListener('click', ()=>requestAnimationFrame(replace.csssFit));
        }
    }
};
/**
 * Open the editor's find (& replace) widget, with Korean labels.
 * @param {any} editor
 * @param {boolean} withReplace
 */
const openSearch = (editor, withReplace)=>{
    /**@type {import('./lib/prism-code-editor/extensions/search/widget.js').SearchWidget} */
    const search = editor.csssSearch;
    if (!search) return;
    search.open(true);
    const el = search.element;
    fixSearchPaste(search);
    const find = /**@type {HTMLInputElement}*/(el.querySelector('.pce-find input'));
    const replace = /**@type {HTMLTextAreaElement}*/(el.querySelector('.pce-replace textarea'));
    if (find) find.placeholder = '찾기';
    const [replaceOne, replaceAll] = /**@type {HTMLElement[]}*/([...el.querySelectorAll('.pce-replace button')]);
    if (replaceOne && replaceOne.textContent == 'Replace') {
        replaceOne.textContent = '바꾸기';
        replaceOne.title = '바꾸기 (Ctrl+Enter)';
    }
    if (replaceAll && replaceAll.textContent == 'All') {
        replaceAll.textContent = '모두';
        replaceAll.title = '모두 바꾸기';
    }
    const expand = el.querySelector('.pce-expand');
    if (withReplace && expand?.getAttribute('aria-expanded') != 'true') {
        /**@type {HTMLElement}*/(expand).click();
    }
    replace?.csssFit?.();
    (withReplace && find?.value ? replace : find)?.focus();
};
const watchCss = async()=>{
    try {
        const FilesPluginApi = (await import('../SillyTavern-FilesPluginApi/api.js')).FilesPluginApi;
        // watch CSS for changes
        const style = document.createElement('style');
        document.body.append(style);
        const path = [
            '~',
            'extensions',
            NAME,
            'style.css',
        ].join('/');
        const ev = await FilesPluginApi.watch(path);
        ev.addEventListener('message', async(/**@type {boolean}*/exists)=>{
            if (!exists) return;
            style.innerHTML = await (await FilesPluginApi.get(path)).text();
            document.querySelector(`#third-party_${NAME}-css`)?.remove();
        });
    } catch { /* empty */ }
};
watchCss();

function isTrueFlag(value) {
    return isTrueBoolean((value ?? 'false') || 'true');
}




const initSettings = ()=>{
    settings = Settings.from(extension_settings.cssSnippets ?? {});
    extension_settings.cssSnippets = settings;
    settings.onCssChanged = ()=>updateCssDebounced();
    const synced = settings.getSynced();
    for (const snippetProps of synced) {
        const snippet = settings.snippetList.find(it=>it.id == snippetProps.id);
        if (snippet) {
            if (!snippetProps.isSynced) {
                if (snippet.isSynced) {
                    snippet.isSynced = false;
                    snippet.save();
                }
                continue;
            }
            if (snippet.modifiedOn < snippetProps.modifiedOn) {
                if (snippetProps.isDeleted) {
                    settings.snippetList.splice(settings.snippetList.indexOf(snippet), 1);
                    snippet.save();
                } else {
                    Object.assign(snippet, snippetProps);
                    snippet.save(true);
                }
            }
        } else if (snippetProps.isSynced && !snippetProps.isDeleted) {
            const newSnippet = Snippet.from(settings, snippetProps);
            settings.snippetList.push(newSnippet);
            newSnippet.save(true);
        }
    }
};
const addTriggerButtons = async()=>{
    // button next to "Custom CSS" in User Settings (wait for it, in case the UI isn't ready yet)
    let h4 = null;
    for (let i = 0; i < 50 && !h4; i++) {
        h4 = document.querySelector('#CustomCSS-block > h4');
        if (!h4) await delay(200);
    }
    if (h4 && !h4.querySelector('.csss--trigger')) {
        const btn = document.createElement('span');
        btn.classList.add('csss--trigger', 'menu_button', 'menu_button_icon', 'fa-solid', 'fa-list-check');
        btn.title = 'Manage CSS snippets';
        btn.addEventListener('click', ()=>showCssManager());
        h4.append(btn);
    } else if (!h4) {
        console.warn('[CSSS]', 'Custom CSS header not found, use the extensions menu or /csss instead');
    }
    // entry in the extensions (wand) menu as a fallback
    const menu = document.querySelector('#extensionsMenu');
    if (menu && !menu.querySelector('#csss--menuItem')) {
        const item = document.createElement('div');
        item.id = 'csss--menuItem';
        item.classList.add('list-group-item', 'flex-container', 'flexGap5', 'interactable');
        item.tabIndex = 0;
        item.title = 'Manage CSS snippets';
        const icon = document.createElement('div');
        icon.classList.add('fa-solid', 'fa-list-check', 'extensionsMenuExtensionButton');
        const label = document.createElement('span');
        label.textContent = 'CSS Snippets';
        item.append(icon, label);
        item.addEventListener('click', ()=>showCssManager());
        menu.append(item);
    }
};
const init = async()=>{
    addTriggerButtons();
    initSettings();
    try {
        FilesPluginApi = (await import('../SillyTavern-FilesPluginApi/api.js')).FilesPluginApi;
        hasFilesPlugin = true;
    } catch { /* empty */ }
    updateCss();
    watchCustomStyle();

    themeLoop();

    SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name: 'csss',
        callback: (args, value)=>showCssManager(),
        helpString: 'Show the CSS Snippet Manager.',
    }));
    SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name: 'csss-on',
        callback: (args, value)=>{
            const snippet = settings.snippetList.find(it=>it.name.toLowerCase() == value.toLowerCase());
            if (!snippet) {
                if (!isTrueFlag(args.quiet)) toastr.warning(`No such snippet: ${value}`);
                return '';
            }
            snippet.isDisabled = false;
            const sdm = snippetDomMapper.find(it=>it.snippet == snippet);
            if (sdm) {
                sdm.li.querySelector('.csss--isDisabled').checked = snippet.isDisabled;
            }
            snippet.save();
            return '';
        },
        namedArgumentList: [
            SlashCommandNamedArgument.fromProps({ name: 'quiet',
                description: 'no warning if snippet does not exist',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                defaultValue: 'false',
            }),
        ],
        unnamedArgumentList: [
            SlashCommandArgument.fromProps({ description: 'name of the snippet to enable',
                typeList: [ARGUMENT_TYPE.STRING],
                isRequired: true,
                enumProvider: ()=>settings.snippetList.map(it=>new SlashCommandEnumValue(it.name)),
            }),
        ],
        helpString: 'Enable a CSS snippet.',
    }));
    SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name: 'csss-off',
        callback: (args, value)=>{
            const snippet = settings.snippetList.find(it=>it.name.toLowerCase() == value.toLowerCase());
            if (!snippet) {
                if (!isTrueFlag(args.quiet)) toastr.warning(`No such snippet: ${value}`);
                return '';
            }
            snippet.isDisabled = true;
            const sdm = snippetDomMapper.find(it=>it.snippet == snippet);
            if (sdm) {
                sdm.li.querySelector('.csss--isDisabled').checked = snippet.isDisabled;
            }
            snippet.save();
            return '';
        },
        namedArgumentList: [
            SlashCommandNamedArgument.fromProps({ name: 'quiet',
                description: 'no warning if snippet does not exist',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                defaultValue: 'false',
            }),
        ],
        unnamedArgumentList: [
            SlashCommandArgument.fromProps({ description: 'name of the snippet to disable',
                typeList: [ARGUMENT_TYPE.STRING],
                isRequired: true,
                enumProvider: ()=>settings.snippetList.map(it=>new SlashCommandEnumValue(it.name)),
            }),
        ],
        helpString: 'Disable a CSS snippet.',
    }));
    SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name: 'csss-create',
        /**
         * @param {{name:string, disabled:string, global:string, theme:string}} args
         * @param {*} value
         */
        callback: (args, value)=>{
            createSnippet(args.name, value, {
                disabled: isTrueBoolean(args.disabled ?? 'false'),
                global: isTrueBoolean(args.global ?? 'true'),
                theme: isTrueBoolean(args.theme ?? 'false'),
            });
            return '';
        },
        namedArgumentList: [
            SlashCommandNamedArgument.fromProps({ name: 'name',
                description: 'name of the new snippet',
                typeList: [ARGUMENT_TYPE.STRING],
                isRequired: true,
            }),
            SlashCommandNamedArgument.fromProps({ name: 'disabled',
                description: 'whether the snippet is disabled',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                enumList: ['true', 'false'],
                defaultValue: 'false',
            }),
            SlashCommandNamedArgument.fromProps({ name: 'global',
                description: 'whether the snippet is global',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                enumList: ['true', 'false'],
                defaultValue: 'true',
            }),
            SlashCommandNamedArgument.fromProps({ name: 'theme',
                description: 'whether the snippet is for the current theme',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                enumList: ['true', 'false'],
                defaultValue: 'false',
            }),
        ],
        unnamedArgumentList: [
            SlashCommandArgument.fromProps({ description: 'CSS content',
                typeList: [ARGUMENT_TYPE.STRING],
                isRequired: true,
            }),
        ],
        helpString: 'Create a new CSS snippet.',
    }));
    SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name: 'csss-delete',
        callback: (args, value)=>{
            const snippet = settings.snippetList.find(it=>it.name.toLowerCase() == value.toLowerCase());
            if (!snippet) {
                if (!isTrueFlag(args.quiet)) toastr.warning(`No such snippet: ${value}`);
                return '';
            }
            deleteSnippetByName(value);
            return '';
        },
        namedArgumentList: [
            SlashCommandNamedArgument.fromProps({ name: 'quiet',
                description: 'no warning if snippet does not exist',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                defaultValue: 'false',
            }),
        ],
        unnamedArgumentList: [
            SlashCommandArgument.fromProps({ description: 'name of the snippet to delete',
                typeList: [ARGUMENT_TYPE.STRING],
                isRequired: true,
                enumProvider: ()=>settings.snippetList.map(it=>new SlashCommandEnumValue(it.name)),
            }),
        ],
        helpString: 'Delete a CSS snippet.',
    }));
    SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name: 'csss-get',
        callback: (args, value)=>{
            const snippet = settings.snippetList.find(it=>it.name.toLowerCase() == value.toLowerCase());
            if (!snippet) {
                if (!isTrueFlag(args.quiet)) toastr.warning(`No such snippet: ${value}`);
                return '';
            }
            if (isTrueFlag(args.all)) {
                return JSON.stringify(snippet);
            } else {
                return snippet.content;
            }
        },
        namedArgumentList: [
            SlashCommandNamedArgument.fromProps({ name: 'quiet',
                description: 'no warning if snippet does not exist',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                defaultValue: 'false',
            }),
            SlashCommandNamedArgument.fromProps({ name: 'all',
                description: 'get all snippet properties as a dictionary',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                defaultValue: 'false',
            }),
        ],
        unnamedArgumentList: [
            SlashCommandArgument.fromProps({ description: 'name of the snippet to retrieve',
                isRequired: true,
                enumProvider: ()=>settings.snippetList.map(it=>new SlashCommandEnumValue(it.name)),
            }),
        ],
        returns: 'snippet content or dictionary with snippet properties',
        helpString: `
            <div>
                Retrieves a CSS snippet's content.
            </div>
            <div>
                Call with <code>all=</code> to retrieve all of the snippet's properties as a
                dictionary instead.
            </div>
            <div>
                <strong>Examples:</strong>
                <ul>
                    <li>
                        <pre><code class="language-stscript">/csss-get My Snippet |\n/echo</code></pre>
                    </li>
                    <li>
                        <pre><code class="language-stscript">/csss-get all= My Snippet |\n/echo</code></pre>
                    </li>
                </ul>
            </div>
        `,
    }));
    SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name: 'csss-update',
        /**
         * @param {{name:string, disabled:string, global:string, theme:string, quiet:string, create:string}} args
         * @param {*} value
         */
        callback: (args, value)=>{
            const snippet = settings.snippetList.find(it=>it.name.toLowerCase() == args.name.toLowerCase());
            if (!snippet) {
                if (isTrueFlag(args.create)) {
                    createSnippet(args.name, value, {
                        disabled: isTrueBoolean(args.disabled ?? 'false'),
                        global: isTrueBoolean(args.global ?? 'true'),
                        theme: isTrueBoolean(args.theme ?? 'false'),
                    });
                    return '';
                }
                if (!isTrueFlag(args.quiet)) toastr.warning(`No such snippet: ${args.name}`);
                return '';
            }
            if (args.disabled !== undefined) {
                snippet.isDisabled = isTrueBoolean(args.disabled ?? 'false');
            }
            if (args.global !== undefined) {
                snippet.isGlobal = isTrueBoolean(args.global ?? 'true');
            }
            if (args.theme !== undefined) {
                if (isTrueBoolean(args.theme ?? 'false')) {
                    if (!snippet.themeList.includes(power_user.theme)) {
                        snippet.themeList.push(power_user.theme);
                        snippet.save();
                    }
                } else {
                    if (snippet.themeList.includes(power_user.theme)) {
                        snippet.themeList.splice(snippet.themeList.indexOf(power_user.theme), 1);
                        snippet.save();
                    }
                }
            }
            if (value?.trim()?.length) {
                snippet.content = value;
            }
            snippet.save();
            return '';
        },
        namedArgumentList: [
            SlashCommandNamedArgument.fromProps({ name: 'name',
                description: 'name of the snippet',
                typeList: [ARGUMENT_TYPE.STRING],
                isRequired: true,
                enumProvider: ()=>settings.snippetList.map(it=>new SlashCommandEnumValue(it.name)),
            }),
            SlashCommandNamedArgument.fromProps({ name: 'disabled',
                description: 'whether the snippet is disabled',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                enumList: ['true', 'false'],
                defaultValue: 'false',
            }),
            SlashCommandNamedArgument.fromProps({ name: 'global',
                description: 'whether the snippet is global',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                enumList: ['true', 'false'],
                defaultValue: 'true',
            }),
            SlashCommandNamedArgument.fromProps({ name: 'theme',
                description: 'whether the snippet is for the current theme',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                enumList: ['true', 'false'],
                defaultValue: 'false',
            }),
            SlashCommandNamedArgument.fromProps({ name: 'create',
                description: 'create the snippet if it does not exist',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                defaultValue: 'false',
            }),
            SlashCommandNamedArgument.fromProps({ name: 'quiet',
                description: 'no warning if snippet does not exist',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                defaultValue: 'false',
            }),
        ],
        unnamedArgumentList: [
            SlashCommandArgument.fromProps({ description: 'CSS content',
                typeList: [ARGUMENT_TYPE.STRING],
                isRequired: true,
            }),
        ],
        helpString: `
            <div>
                Update a CSS snippet.
            </div>
            <div>
                <strong>Examples:</strong>
                <ul>
                    <li>
                        <pre><code class="language-stscript">/csss-update name="My Snippet" * { color: red; }</code></pre>
                    </li>
                    <li>
                        <pre><code class="language-stscript">/csss-update name="My Snippet" theme=true</code></pre>
                    </li>
                </ul>
            </div>
        `,
    }));
};
/** current theme + char/group, read cheaply (no getContext()) */
const getThemeChatKey = ()=>`${power_user.theme}\u0000${this_chid ?? ''}\u0000${selected_group ?? ''}`;
let lastThemeChatKey;
const checkThemeChat = ()=>{
    const key = getThemeChatKey();
    if (key == lastThemeChatKey) return;
    lastThemeChatKey = key;
    updateCss();
    if (manager) {
        for (const snippet of settings.snippetList) {
            if (!snippet.li) continue;
            /**@type {HTMLInputElement}*/(snippet.li.querySelector('.csss--isTheme')).checked = snippet.isTheme;
            /**@type {HTMLInputElement}*/(snippet.li.querySelector('.csss--isChat')).checked = snippet.isChat;
        }
    }
};
const themeLoop = ()=>{
    lastThemeChatKey = getThemeChatKey();
    // react to ST events instead of polling constantly
    for (const type of [event_types.CHAT_CHANGED, event_types.SETTINGS_UPDATED, event_types.GROUP_UPDATED]) {
        if (type) eventSource.on(type, ()=>checkThemeChat());
    }
    // slow, cheap fallback (theme switches don't always fire an event)
    setInterval(checkThemeChat, 2000);
};



/**@type {Settings} */
let settings;
/**@type {HTMLElement} */
let manager;
/**@type {HTMLElement} */
let snippetTemplate;
/**@type {HTMLStyleElement} */
let style;
/**@type {Boolean} */
let isExporting = false;
/**@type {Object[]} */
let selectedList = [];
/**@type {HTMLElement} */
let selectedCount;
/**@type {HTMLElement} */
let expAll;
/**@type {{snippet:Snippet, li:HTMLElement}[]} */
let snippetDomMapper = [];
/**@type {HTMLElement} */
let collapser;
/**@type {HTMLElement} */
let list;
/**@type {Boolean} */
let hasFilesPlugin = false;
/**@type {typeof import('../SillyTavern-FilesPluginApi/api.js').FilesPluginApi} */
export let FilesPluginApi;

const sanitize = (css)=>{
    const style = document.createElement('style');
    style.innerHTML = css;
    document.head.append(style);
    const sheet = style.sheet;
    style.remove();
    return Array.from(sheet.cssRules).map(it=>(it.cssText) ?? '').join('\n');
};
/*
 * === --custom-theme-style-inputs MERGING ===
 * The "Custom Theme Style Inputs" extension reads one JSON array from the CSS variable
 * --custom-theme-style-inputs on :root. A CSS variable can only have one value, so a snippet that
 * declares it replaces the theme's whole list and the theme's own inputs disappear.
 * Instead, take the arrays out of the snippets, add their entries to the theme's list
 * (same varId → the snippet's entry replaces the theme's), and declare the combined list once.
 */
const CTSI_VAR = '--custom-theme-style-inputs';
const isNameChar = (c)=>!!c && /[\w-]/.test(c);
/** index just past the string starting at i (quote at css[i]) */
const skipCssString = (css, i)=>{
    const q = css[i];
    for (i++; i < css.length; i++) {
        if (css[i] == '\\') i++;
        else if (css[i] == q || css[i] == '\n') return i + 1;
    }
    return css.length;
};
/** index just past the bracket that closes the "[" at css[i], or -1 */
const matchArrayEnd = (css, i)=>{
    let depth = 0;
    for (; i < css.length; i++) {
        const c = css[i];
        if (c == '"' || c == "'") { i = skipCssString(css, i) - 1; continue; }
        if (c == '[' || c == '{') depth++;
        else if (c == ']' || c == '}') { depth--; if (depth == 0) return c == ']' ? i + 1 : -1; }
    }
    return -1;
};
/**
 * Find every `--custom-theme-style-inputs: [ ... ]` declaration outside comments and strings.
 * @param {string} css
 * @returns {{start:number, end:number, json:string}[]} start..end covers the whole declaration (incl. !important and ;)
 */
const scanInputsDecls = (css)=>{
    const res = [];
    const n = css.length;
    let i = 0;
    while (i < n) {
        const c = css[i];
        if (c == '/' && css[i + 1] == '*') {
            const e = css.indexOf('*/', i + 2);
            i = e < 0 ? n : e + 2;
            continue;
        }
        if (c == '"' || c == "'") { i = skipCssString(css, i); continue; }
        if (c == '-' && css.startsWith(CTSI_VAR, i) && !isNameChar(css[i - 1]) && !isNameChar(css[i + CTSI_VAR.length])) {
            let j = i + CTSI_VAR.length;
            while (/\s/.test(css[j] ?? '')) j++;
            if (css[j] == ':') {
                j++;
                while (/\s/.test(css[j] ?? '')) j++;
                const valEnd = css[j] == '[' ? matchArrayEnd(css, j) : -1;
                if (valEnd > 0) {
                    let k = valEnd;
                    while (/\s/.test(css[k] ?? '')) k++;
                    if (css.slice(k, k + 10).toLowerCase() == '!important') {
                        k += 10;
                        while (/\s/.test(css[k] ?? '')) k++;
                    }
                    if (css[k] == ';') k++;
                    res.push({ start:i, end:k, json:css.slice(j, valEnd) });
                    i = k;
                    continue;
                }
            }
        }
        i++;
    }
    return res;
};
/** @returns {any[]|null} the entries, or null when the text is not a JSON array */
const parseInputs = (json)=>{
    for (const text of [json, json.replace(/,(\s*[\]}])/g, '$1')]) {
        try {
            const arr = JSON.parse(text);
            if (Array.isArray(arr)) return arr;
        } catch { /* try the lenient form */ }
    }
    return null;
};
let lastInputs = null;
let badInputsWarned = '';
let badInputsTimer;
/**
 * Take the --custom-theme-style-inputs arrays out of the snippet CSS and append one combined
 * declaration (theme entries + snippet entries).
 * @param {string} css snippet CSS
 * @returns {string}
 */
const mergeThemeInputs = (css)=>{
    const decls = scanInputsDecls(css);
    const items = [];
    let out = css;
    let bad = 0;
    for (let i = decls.length - 1; i >= 0; i--) {
        const d = decls[i];
        const arr = parseInputs(d.json);
        // a broken list is left out too, so it cannot wipe out the theme's inputs
        if (arr) items.unshift(...arr); else bad++;
        out = `${out.slice(0, d.start)}/* ${CTSI_VAR}: ${arr ? 'merged with the theme\'s list below' : 'left out (not a valid JSON list)'} */${out.slice(d.end)}`;
    }
    // warn only once the broken list has stayed the same for a moment (not on every keystroke)
    clearTimeout(badInputsTimer);
    if (bad) {
        const key = decls.map(d=>d.json).join('|');
        if (badInputsWarned != key) {
            badInputsTimer = setTimeout(()=>{
                badInputsWarned = key;
                toastr.warning(`스니펫의 ${CTSI_VAR} 목록 형식이 올바르지 않아서 이 목록은 빼고 적용했어요. 테마 목록은 그대로예요. 쉼표·따옴표·괄호를 확인해 주세요.`, 'ThemeCssPlus');
            }, 2500);
        }
    }
    let merged = null;
    if (items.length) {
        // in the theme, as in any CSS, the last declaration of the variable is the one in effect
        const themeCss = document.getElementById('custom-style')?.textContent ?? '';
        const themeDecls = scanInputsDecls(themeCss);
        let base = [];
        for (let i = themeDecls.length - 1; i >= 0; i--) {
            const arr = parseInputs(themeDecls[i].json);
            if (arr) { base = arr; break; }
        }
        merged = [...base];
        const at = new Map();
        merged.forEach((e, i)=>{ if (e?.varId && !at.has(e.varId)) at.set(e.varId, i); });
        for (const e of items) {
            if (e?.varId && at.has(e.varId)) {
                merged[at.get(e.varId)] = e;
            } else {
                if (e?.varId) at.set(e.varId, merged.length);
                merged.push(e);
            }
        }
        out += [
            '\n\n\n\n',
            '/*',
            ` * === ${CTSI_VAR}: THEME + SNIPPETS ===`,
            ' */',
            // html:root beats the theme's :root even if the theme also uses !important
            `html:root { ${CTSI_VAR}: ${JSON.stringify(merged)} !important; }`,
        ].join('\n');
    }
    const key = merged ? JSON.stringify(merged) : '';
    if (lastInputs !== null && key != lastInputs) {
        // let the inputs extension rebuild its list (it re-reads the variable on SETTINGS_UPDATED)
        setTimeout(()=>eventSource.emit(event_types.SETTINGS_UPDATED), 0);
    }
    lastInputs = key;
    return out;
};
/** re-merge when the theme's Custom CSS changes */
let customStyleWatched = null;
const watchCustomStyle = ()=>{
    const mo = new MutationObserver(()=>updateCssDebounced());
    const attach = ()=>{
        const el = document.getElementById('custom-style');
        if (!el || el == customStyleWatched) return;
        customStyleWatched = el;
        mo.observe(el, { childList:true, characterData:true, subtree:true });
        updateCssDebounced();
    };
    new MutationObserver(attach).observe(document.head, { childList:true });
    attach();
};

/** last CSS written to the page, to avoid needless (expensive) full-page style recalculation */
let lastCss = null;
const updateCss = ()=>{
    if (!style) {
        style = document.createElement('style');
        style.id = 'csss--css-snippets';
        document.head.append(style);
    }
    const snips = [];
    let css = [
        '/*',
        ' * === GLOBAL SNIPPETS ===',
        ' */',
        sanitize(settings.snippetList
            .filter(it=>!snips.includes(it) && !it.isDisabled && it.isGlobal)
            .map(it=>(snips.push(it),`/* SNIPPET: ${it.name} */\n${it.content}`))
            .join('\n\n'),
        ),
        '\n\n\n\n',
        '/*',
        ' * === THEME SNIPPETS ===',
        ' */',
        sanitize(settings.snippetList
            ?.filter(it=>!snips.includes(it) && it.isTheme && (it.isChat || it.charList.length + it.groupList.length == 0) && !it.isDisabled)
            ?.map(it=>(snips.push(it),`/* SNIPPET: ${it.name} */\n${it.content}`))
            ?.join('\n\n'),
        ),
        '\n\n\n\n',
        '/*',
        ' * === CHAR SNIPPETS ===',
        ' */',
        sanitize(settings.snippetList
            ?.filter(it=>!snips.includes(it) && it.isChat && (it.isTheme || it.themeList.length == 0) && !it.isDisabled)
            ?.map(it=>(snips.push(it),`/* SNIPPET: ${it.name} */\n${it.content}`))
            ?.join('\n\n'),
        ),
    ].join('\n');
    css = mergeThemeInputs(css);
    if (css == lastCss) return;
    lastCss = css;
    style.textContent = css;
};

/**
 * Layers (manager, editor, dialogs) that the phone / browser back button closes.
 * @type {{close:()=>(boolean|void)}[]}
 */
const backStack = [];
let ignorePop = 0;
window.addEventListener('popstate', ()=>{
    if (ignorePop > 0) {
        ignorePop--;
        return;
    }
    const entry = backStack.pop();
    if (!entry) return;
    if (entry.close() === false) {
        // closing was refused (e.g. user wants to keep editing) -> restore the history entry
        backStack.push(entry);
        history.pushState({ csss: true }, '');
    }
});
/**
 * Register a layer that the back button should close.
 * @param {()=>(boolean|void)} close called when back is pressed; return false to stay open
 * @returns {()=>void} call this when the layer was closed by a button instead
 */
const registerBack = (close)=>{
    const entry = { close };
    backStack.push(entry);
    history.pushState({ csss: true }, '');
    return ()=>{
        const idx = backStack.indexOf(entry);
        if (idx == -1) return;
        const count = backStack.length - idx;
        backStack.splice(idx);
        ignorePop++;
        history.go(-count);
    };
};
/**@type {()=>void} */
let releaseManagerBack;
/**@type {()=>void} */
let releaseSettingsBack;

// typing in the editor saves on every keystroke: apply CSS at most every 150ms
const updateCssDebounced = debounce(()=>updateCss(), 150);

/**
 * Syntax-highlighted preview for the snippet list. Only the first lines are rendered:
 * the preview box shows a few lines anyway, and highlighting whole themes is slow on phones.
 * @param {string} content
 */
const previewHtml = (content)=>{
    const maxLines = 40;
    const lines = (content ?? '').split('\n');
    const shown = lines.length > maxLines ? `${lines.slice(0, maxLines).join('\n')}\n/* … +${lines.length - maxLines} lines */` : content ?? '';
    return highlightText(shown, 'css');
};

const updateExportSelection = ()=>{
    selectedCount.textContent = `${selectedList.length}`;
    const filtered = snippetDomMapper.filter(it=>!it.li.classList.contains('csss--isFiltered') && !it.li.classList.contains('csss--isHidden')).map(it=>it.snippet);
    const isAll = selectedList.length == settings.snippetList.length;
    const isFiltered = selectedList.length == filtered.length && !selectedList.find(it=>!filtered.includes(it));
    if (isFiltered && !isAll) {
        expAll.title = 'Select all snippets, including hidden / filtered';
    } else if (isAll) {
        expAll.title = 'Deselect all snippets';
    } else {
        expAll.title = 'Select all visible / unfiltered snippets';
    }
};

/**
 *
 * @param {Snippet} snippet
 */
const showThemes = (snippet) => {
    const blocker = document.createElement('div'); {
        blocker.classList.add('csss--blocker');
        const body = document.createElement('div'); {
            body.classList.add('csss--body');
            body.classList.add('csss--themes');
            const head = document.createElement('div'); {
                head.classList.add('csss--themesHead');
                const h3 = document.createElement('h3'); {
                    h3.textContent = `Snippet: "${snippet.name}"`;
                    head.append(h3);
                }
                body.append(head);
            }
            const contentContainer = document.createElement('div'); {
                contentContainer.classList.add('csss--themesContent');
                const h4 = document.createElement('h4'); {
                    h4.textContent = 'Themes';
                    contentContainer.append(h4);
                }
                const content = document.createElement('div'); {
                    // content.classList.add('csss--themesContent');
                    const themes = [...document.querySelectorAll('#themes > option')].map(it=>it.textContent);
                    for (const theme of themes) {
                        const item = document.createElement('label'); {
                            item.classList.add('csss--themesItem');
                            const cb = document.createElement('input'); {
                                cb.type = 'checkbox';
                                cb.checked = snippet.themeList.includes(theme);
                                cb.addEventListener('click', ()=>{
                                    if (theme == power_user.theme) {
                                        const ogCb = snippetDomMapper.find(it=>it.snippet == snippet).li.querySelector('.csss--isTheme');
                                        ogCb.click();
                                        cb.checked = ogCb.checked;
                                    } else {
                                        if (cb.checked) {
                                            if (!snippet.themeList.includes(theme)) {
                                                snippet.themeList.push(theme);
                                                snippet.save();
                                            }
                                        } else {
                                            if (snippet.themeList.includes(theme)) {
                                                snippet.themeList.splice(snippet.themeList.indexOf(theme), 1);
                                                snippet.save();
                                            }
                                        }
                                    }
                                });
                                item.append(cb);
                            }
                            const lbl = document.createElement('div'); {
                                lbl.textContent = theme;
                                item.append(lbl);
                            }
                            content.append(item);
                        }
                    }
                    let first = true;
                    for (const theme of snippet.themeList) {
                        if (!themes.includes(theme)) {
                            if (first) {
                                first = false;
                                content.append(document.createElement('hr'));
                            }
                            const item = document.createElement('label'); {
                                item.classList.add('csss--themesItem');
                                const cb = document.createElement('input'); {
                                    cb.type = 'checkbox';
                                    cb.checked = true;
                                    cb.addEventListener('click', ()=>{
                                        if (theme == power_user.theme) {
                                            const ogCb = snippetDomMapper.find(it=>it.snippet == snippet).li.querySelector('.csss--isTheme');
                                            ogCb.click();
                                            cb.checked = ogCb.checked;
                                        } else {
                                            if (cb.checked) {
                                                if (!snippet.themeList.includes(theme)) {
                                                    snippet.themeList.push(theme);
                                                    snippet.save();
                                                }
                                            } else {
                                                if (snippet.themeList.includes(theme)) {
                                                    snippet.themeList.splice(snippet.themeList.indexOf(theme), 1);
                                                    snippet.save();
                                                }
                                            }
                                        }
                                    });
                                    item.append(cb);
                                }
                                const lbl = document.createElement('div'); {
                                    lbl.textContent = theme;
                                    item.append(lbl);
                                }
                                content.append(item);
                            }
                        }
                    }
                    contentContainer.append(content);
                }

                contentContainer.append(document.createElement('hr'));
                const h4Chats = document.createElement('h4'); {
                    h4Chats.textContent = 'Chars';
                    contentContainer.append(h4Chats);
                }
                const contentChats = document.createElement('div'); {
                    // contentChats.classList.add('csss--themesContent');
                    for (const char of snippet.charList) {
                        const item = document.createElement('label'); {
                            item.classList.add('csss--themesItem');
                            const cb = document.createElement('input'); {
                                cb.type = 'checkbox';
                                cb.checked = true;
                                cb.addEventListener('click', ()=>{
                                    if (char == characters[getContext().characterId]?.avatar) {
                                        const ogCb = snippetDomMapper.find(it=>it.snippet == snippet).li.querySelector('.csss--isChat');
                                        ogCb.click();
                                        cb.checked = ogCb.checked;
                                    } else {
                                        if (cb.checked) {
                                            if (!snippet.charList.includes(char)) {
                                                snippet.charList.push(char);
                                                snippet.save();
                                            }
                                        } else {
                                            if (snippet.charList.includes(char)) {
                                                snippet.charList.splice(snippet.charList.indexOf(char), 1);
                                                snippet.save();
                                            }
                                        }
                                    }
                                });
                                item.append(cb);
                            }
                            const lbl = document.createElement('div'); {
                                lbl.textContent = `Char: ${characters.find(it=>it.avatar == char)?.name ?? 'DELETED'} (${char})`;
                                item.append(lbl);
                            }
                            contentChats.append(item);
                        }
                    }
                    for (const char of snippet.groupList) {
                        const item = document.createElement('label'); {
                            item.classList.add('csss--themesItem');
                            const cb = document.createElement('input'); {
                                cb.type = 'checkbox';
                                cb.checked = true;
                                cb.addEventListener('click', ()=>{
                                    if (char == getContext().groupId) {
                                        const ogCb = snippetDomMapper.find(it=>it.snippet == snippet).li.querySelector('.csss--isChat');
                                        ogCb.click();
                                        cb.checked = ogCb.checked;
                                    } else {
                                        if (cb.checked) {
                                            if (!snippet.groupList.includes(char)) {
                                                snippet.groupList.push(char);
                                                snippet.save();
                                            }
                                        } else {
                                            if (snippet.groupList.includes(char)) {
                                                snippet.groupList.splice(snippet.groupList.indexOf(char), 1);
                                                snippet.save();
                                            }
                                        }
                                    }
                                });
                                item.append(cb);
                            }
                            const lbl = document.createElement('div'); {
                                lbl.textContent = `Group: ${groups.find(it=>it.id == char)?.name ?? 'DELETED'} (${char})`;
                                item.append(lbl);
                            }
                            contentChats.append(item);
                        }
                    }
                    contentContainer.append(contentChats);
                }
                body.append(contentContainer);
            }
            const ok = document.createElement('button'); {
                ok.classList.add('csss--ok');
                ok.classList.add('menu_button');
                ok.textContent = 'OK';
                ok.addEventListener('click', ()=>{
                    blocker.remove();
                    release();
                });
                body.append(ok);
            }
            blocker.append(body);
        }
        manager.append(blocker);
    }
    const release = registerBack(()=>{
        blocker.remove();
    });
};
/**
 *
 * @param {Snippet} snippet
 * @param {HTMLElement} ta
 */
const expand = (snippet, ta) => {
    /**@type {import('./lib/prism-code-editor/types.js').PrismEditor} */
    let editor;
    const original = snippet.content;
    const isChanged = ()=>editor && editor.value != original;
    const confirmDiscard = ()=>!isChanged() || confirm('수정한 내용을 버리고 원래대로 되돌릴까요?');
    const finish = ()=>{
        ta.innerHTML = previewHtml(snippet.content);
        editor.remove();
        blocker.remove();
    };
    const revert = ()=>{
        if (snippet.content != original) {
            snippet.content = original;
            snippet.save();
        }
        finish();
    };
    const blocker = document.createElement('div'); {
        blocker.classList.add('csss--blocker');
        const body = document.createElement('div'); {
            body.classList.add('csss--body');
            body.classList.add('csss--expand');
            const content = document.createElement('div'); {
                content.classList.add('csss--editor');
                editor = createSnippetEditor(content, snippet);
                body.append(content);
            }
            const actions = document.createElement('div'); {
                actions.classList.add('csss--dialogActions');
                const find = document.createElement('button'); {
                    find.classList.add('csss--find', 'menu_button', 'fa-solid', 'fa-magnifying-glass');
                    find.title = '찾기 (Ctrl+F)';
                    find.addEventListener('click', ()=>openSearch(editor, false));
                    actions.append(find);
                }
                const replace = document.createElement('button'); {
                    replace.classList.add('csss--replace', 'menu_button', 'fa-solid', 'fa-right-left');
                    replace.title = '찾아 바꾸기';
                    replace.addEventListener('click', ()=>openSearch(editor, true));
                    actions.append(replace);
                }
                const spacer = document.createElement('div'); {
                    spacer.classList.add('csss--spacer');
                    actions.append(spacer);
                }
                const cancel = document.createElement('button'); {
                    cancel.classList.add('csss--cancel');
                    cancel.classList.add('menu_button');
                    cancel.textContent = '취소';
                    cancel.title = '수정한 내용을 버리고 돌아가기 (뒤로가기)';
                    cancel.addEventListener('click', ()=>{
                        if (!confirmDiscard()) return;
                        revert();
                        release();
                    });
                    actions.append(cancel);
                }
                const ok = document.createElement('button'); {
                    ok.classList.add('csss--ok');
                    ok.classList.add('menu_button');
                    ok.textContent = 'OK';
                    ok.title = '수정한 내용 적용';
                    ok.addEventListener('click', ()=>{
                        snippet.content = editor.value;
                        snippet.save();
                        finish();
                        release();
                    });
                    actions.append(ok);
                }
                body.append(actions);
            }
            blocker.append(body);
        }
        manager.append(blocker);
    }
    // phone / browser back button = cancel
    const release = registerBack(()=>{
        if (!confirmDiscard()) return false;
        revert();
    });
};
/**
 * @param {Snippet} snippet
 */
const makeSnippetDom = (snippet)=>{
    let noSave = true;
    const li = /**@type {HTMLElement} */(snippetTemplate.cloneNode(true)); {
        li.snippet = snippet;
        snippet.li = li;
        snippetDomMapper.push({ snippet, li });
        li.setAttribute('data-csss', snippet.name);
        li.addEventListener('click', ()=>{
            if (!isExporting) return;
            li.classList.toggle('csss--selected');
            if (li.classList.contains('csss--selected')) {
                selectedList.push(snippet);
            } else {
                const idx = selectedList.indexOf(snippet);
                if (idx != -1) {
                    selectedList.splice(idx, 1);
                }
            }
            updateExportSelection();
        });
        const collapseToggle = li.querySelector('.csss--collapse');
        collapseToggle.addEventListener('click', ()=>{
            const result = li.classList.toggle('csss--isCollapsed');
            collapseToggle.classList[result ? 'add' : 'remove']('fa-angle-down');
            collapseToggle.classList[!result ? 'add' : 'remove']('fa-angle-up');
            snippet.isCollapsed = result;
            const uncol = settings.snippetList.filter(it=>!it.isCollapsed);
            if (uncol.length > 0) {
                collapser.classList.remove('fa-angles-down');
                collapser.classList.add('fa-angles-up');
                collapser.title = 'Collapse snippets';
            } else {
                collapser.classList.add('fa-angles-down');
                collapser.classList.remove('fa-angles-up');
                collapser.title = 'Uncollapse snippets';
            }
            if (!noSave) snippet.save();
        });
        if (snippet.isCollapsed) {
            collapseToggle.click();
        }
        /**@type {HTMLInputElement} */
        const name = li.querySelector('.csss--name'); {
            name.value = snippet.name;
            name.addEventListener('paste', (evt)=>evt.stopPropagation());
            name.addEventListener('input', ()=>{
                snippet.name = name.value.trim();
                li.setAttribute('data-csss', snippet.name);
                if (!noSave) snippet.save();
            });
        }
        /**@type {HTMLInputElement} */
        const isDisabled = li.querySelector('.csss--isDisabled'); {
            isDisabled.checked = snippet.isDisabled;
            isDisabled.addEventListener('click', ()=>{
                snippet.isDisabled = isDisabled.checked;
                if (!noSave) snippet.save();
            });
        }
        /**@type {HTMLInputElement} */
        const isGlobal = li.querySelector('.csss--isGlobal'); {
            isGlobal.checked = snippet.isGlobal;
            isGlobal.addEventListener('click', ()=>{
                snippet.isGlobal = isGlobal.checked;
                if (!noSave) snippet.save();
            });
        }
        /**@type {HTMLInputElement} */
        const isSynced = li.querySelector('.csss--isSynced'); {
            isSynced.checked = snippet.isSynced;
            isSynced.addEventListener('click', ()=>{
                snippet.isSynced = isSynced.checked;
                if (!noSave) snippet.save();
            });
        }
        /**@type {HTMLInputElement} */
        const isTheme = li.querySelector('.csss--isTheme'); {
            isTheme.checked = snippet.isTheme;
            isTheme.parentElement.classList[snippet.themeList.length ? 'add' : 'remove']('csss--isUsed');
            isTheme.addEventListener('click', ()=>{
                if (snippet.isTheme) {
                    snippet.themeList.splice(snippet.themeList.indexOf(power_user.theme), 1);
                } else {
                    snippet.themeList.push(power_user.theme);
                }
                if (!noSave) snippet.save();
                isTheme.parentElement.classList[snippet.themeList.length ? 'add' : 'remove']('csss--isUsed');
            });
        }
        /**@type {HTMLInputElement} */
        const isChat = li.querySelector('.csss--isChat'); {
            isChat.checked = snippet.isChat;
            isChat.parentElement.classList[snippet.charList.length + snippet.groupList.length ? 'add' : 'remove']('csss--isUsed');
            isChat.addEventListener('click', (evt)=>{
                if (getCurrentChatId() == null) return evt.preventDefault();
                if (snippet.isChat) {
                    if (getContext().characterId != null) {
                        snippet.charList.splice(snippet.charList.indexOf(characters[getContext().characterId].avatar), 1);
                    } else if (getContext().groupId != null) {
                        snippet.groupList.splice(snippet.groupList.indexOf(getContext().groupId), 1);
                    }
                } else {
                    if (getContext().characterId != null) {
                        snippet.charList.push(characters[getContext().characterId].avatar);
                    } else if (getContext().groupId != null) {
                        snippet.groupList.push(getContext().groupId);
                    }
                }
                isChat.parentElement.classList[snippet.charList.length + snippet.groupList.length ? 'add' : 'remove']('csss--isUsed');
                if (!noSave) snippet.save();
            });
        }
        /**@type {HTMLElement} */
        const contentSyntaxInner = li.querySelector('.csss--contentSyntaxInner');
        contentSyntaxInner.innerHTML = previewHtml(snippet.content);
        contentSyntaxInner.addEventListener('click', (evt)=>{
            expand(snippet, contentSyntaxInner);
        });
        /**@type {HTMLElement} */
        const max = li.querySelector('.csss--max'); {
            max.addEventListener('click', ()=>{
                expand(snippet, contentSyntaxInner);
            });
        }
        /**@type {HTMLElement} */
        const ide = li.querySelector('.csss--ide'); {
            if (!hasFilesPlugin) ide.replaceWith(document.createElement('div'));
            else {
                ide.addEventListener('click', async()=>{
                    if (snippet.isWatching) {
                        console.log('[CSSS]', 'UNWATCHING');
                        await snippet.stopEditLocally();
                        return;
                    }
                    console.log('[CSSS]', 'WATCHING');
                    ide.classList.add('csss--isWatching');
                    await snippet.editLocally();
                    ide.classList.remove('csss--isWatching');
                });
            }
        }
        /**@type {HTMLElement} */
        const themes = li.querySelector('.csss--themes'); {
            themes.addEventListener('click', ()=>{
                showThemes(snippet);
            });
        }
        /**@type {HTMLElement} */
        const remove = li.querySelector('.csss--remove'); {
            remove.addEventListener('click', ()=>{
                if (confirm('Are you sure you want to delete this CSS snippet?\n\nThis cannot be undone!')) {
                    deleteSnippet(snippet);
                }
            });
        }
    }
    noSave = false;
    return li;
};
/**
 *
 * @param {string} name
 * @param {string} content
 * @param {{disabled?:boolean, global?:boolean, theme?:boolean}} options
 */
const createSnippet = (name = null, content = null, { disabled, global, theme } = {})=>{
    const snippet = new Snippet(settings);
    if (name !== null) snippet.name = name;
    if (content !== null) snippet.content = content;
    snippet.isDisabled = disabled ?? false;
    snippet.isGlobal = global ?? true;
    if (theme ?? false) {
        if (!Object.keys(settings.themeSnippets).includes(power_user.theme)) {
            settings.themeSnippets[power_user.theme] = [];
        }
        settings.themeSnippets[power_user.theme].push(snippet.name);
    }
    settings.snippetList.push(snippet);
    if (manager) {
        const li = makeSnippetDom(snippet);
        list.append(li);
        li.scrollIntoView();
    }
    snippet.save();
};
const deleteSnippetByName = (name)=>{
    const snippet = settings.snippetList.find(it=>it.name == name);
    deleteSnippet(snippet);
};
/**
 *
 * @param {Snippet} snippet
 */
const deleteSnippet = (snippet)=>{
    snippet.isDeleted = true;
    settings.snippetList.splice(settings.snippetList.indexOf(snippet), 1);
    const sdm = snippetDomMapper.find(it=>it.snippet == snippet);
    if (sdm) {
        sdm.li?.remove();
        snippetDomMapper.splice(snippetDomMapper.indexOf(sdm), 1);
    }
    snippet.save();
};
const closeCssManager = (fromBack = false)=>{
    if (!manager) return '';
    stopViewportSync();
    if (!fromBack) releaseManagerBack?.();
    releaseManagerBack = null;
    settings.snippetList.filter(it=>it.isWatching).forEach(it=>it.stopEditLocally());
    if (settings.dom?.classList.contains('csss--active')) settings.hide();
    try { $(list).sortable('destroy'); } catch { /* empty */ }
    manager.remove();
    manager = null;
    isExporting = false;
    while (selectedList.length > 0) selectedList.pop();
    while (snippetDomMapper.pop());
    return '';
};
/**
 * SillyTavern asks for interactive-widget=resizes-content, so on Android the keyboard already
 * shrinks the page itself and the panel (top + bottom: 0) follows it without any script. Only where
 * the keyboard merely overlays the page (iOS) do we size the panel from the visual viewport.
 */
let viewportFrame = null;
const syncViewport = ()=>{
    viewportFrame = null;
    const vv = window.visualViewport;
    if (!vv || !manager) return;
    const overlaid = vv.height < window.innerHeight - 1 || vv.offsetTop > 0;
    if (overlaid) {
        manager.style.setProperty('--csss-vv-height', `calc(${vv.height}px - var(--topBarBlockSize, 0px))`);
        manager.style.setProperty('--csss-vv-top', `${vv.offsetTop}px`);
    } else {
        manager.style.removeProperty('--csss-vv-height');
        manager.style.removeProperty('--csss-vv-top');
    }
};
const onViewportChange = ()=>{
    if (viewportFrame == null) viewportFrame = requestAnimationFrame(syncViewport);
};
const startViewportSync = ()=>{
    syncViewport();
    window.visualViewport?.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('scroll', onViewportChange);
};
const stopViewportSync = ()=>{
    window.visualViewport?.removeEventListener('resize', onViewportChange);
    window.visualViewport?.removeEventListener('scroll', onViewportChange);
    if (viewportFrame != null) cancelAnimationFrame(viewportFrame);
    viewportFrame = null;
};
/**
 * Make the manager panel draggable by its header.
 * @param {HTMLElement} panel
 * @param {HTMLElement} handle
 */
const makeDraggable = (panel, handle)=>{
    handle.addEventListener('pointerdown', (evt)=>{
        if (evt.button != 0) return;
        if (window.matchMedia('(max-width: 1000px)').matches) return;
        evt.preventDefault();
        const rect = panel.getBoundingClientRect();
        const dx = evt.clientX - rect.left;
        const dy = evt.clientY - rect.top;
        const move = (e)=>{
            const left = Math.min(Math.max(0, e.clientX - dx), window.innerWidth - 50);
            const top = Math.min(Math.max(0, e.clientY - dy), window.innerHeight - 50);
            panel.style.left = `${left}px`;
            panel.style.top = `${top}px`;
            panel.style.transform = 'none';
        };
        const up = ()=>{
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
    });
};
const showCssManager = async()=>{
    try {
        return await showCssManagerInner();
    } catch (err) {
        console.error('[CSSS]', 'failed to open manager', err);
        manager?.remove();
        manager = null;
        toastr.error(`${err?.message ?? err}`, 'ThemeCssPlus: 매니저 열기 오류', { timeOut: 0, extendedTimeOut: 0, closeButton: true });
        return '';
    }
};
const showCssManagerInner = async()=>{
    if (manager) {
        manager.focus();
        return '';
    }
    while (snippetDomMapper.pop());
    const response = await fetch(new URL('html/manager.html', BASE_URL));
    if (!response.ok) {
        toastr.error('Failed to load the CSS Snippets manager template.');
        return '';
    }
    const tpl = new DOMParser().parseFromString(await response.text(), 'text/html');
    /**@type {HTMLElement} */
    const dom = /**@type {HTMLElement}*/(document.importNode(tpl.querySelector('#csss--root'), true));

    manager = document.createElement('div');
    manager.id = 'csss--overlay';
    manager.tabIndex = -1;
    manager.append(dom);

    // close button (X)
    dom.querySelector('#csss--close').addEventListener('click', ()=>closeCssManager());
    makeDraggable(manager, dom.querySelector('#csss--head > h4'));

    // keep SillyTavern's global shortcuts from firing while working in the manager
    manager.addEventListener('keydown', (evt)=>{
        if (evt.key == 'Escape' && !manager.querySelector('.csss--blocker, .csss--filterMenu, #csss--settings-v2.csss--active')) {
            closeCssManager();
        }
        evt.stopPropagation();
    });

    collapser = dom.querySelector('#csss--collapse');
    collapser.addEventListener('click', ()=>{
        const uncol = settings.snippetList.filter(it=>!it.isCollapsed);
        if (uncol.length > 0) {
            uncol.forEach(snippet=>snippetDomMapper.find(sdm=>sdm.snippet == snippet).li.querySelector('.csss--collapse').click());
        } else {
            settings.snippetList.forEach(snippet=>snippetDomMapper.find(sdm=>sdm.snippet == snippet).li.querySelector('.csss--collapse').click());
        }
    });
    // @ts-ignore
    snippetTemplate = dom.querySelector('#csss--snippet').content.querySelector('.csss--snippet');
    list = dom.querySelector('#csss--list');
    settings.snippetList.forEach(snippet=>{
        const li = makeSnippetDom(snippet);
        list.append(li);
    });
    /**@type {HTMLInputElement} */
    const imp = dom.querySelector('#csss--import-file');
    imp.addEventListener('input', async()=>{
        for (const file of imp.files) {
            try {
                importSnippets(await file.text());
            } catch { /* empty */ }
        }
        imp.value = '';
    });
    const importSnippets = (text)=>{
        const snippets = [];
        try {
            snippets.push(...JSON.parse(text).map(it=>Snippet.from(settings, it)));
        } catch {
            // if not JSON, treat as plain CSS
            snippets.push(new Snippet(settings, text));
        }

        let jumped = false;
        for (const snippet of snippets) {
            try {
                settings.snippetList.push(snippet);
                const li = makeSnippetDom(snippet);
                list.append(li);
                if (!jumped) {
                    li.scrollIntoView();
                    jumped = true;
                }
            } catch { /* empty */ }
        }
        settings.save();
    };
    dom.querySelector('#csss--import').addEventListener('click', ()=>imp.click());
    manager.addEventListener('paste', (evt)=>{
        const target = /**@type {HTMLElement}*/(evt.target);
        if (target.closest?.('input, textarea, [contenteditable], .csss--blocker, #csss--settings-v2')) return;
        evt.preventDefault();
        evt.stopPropagation();
        importSnippets(evt.clipboardData.getData('text'));
    });
    let exp = dom.querySelector('#csss--export');
    expAll = dom.querySelector('#csss--export-selectAll');
    let expMsg = dom.querySelector('#csss--export-message');
    let expCopy = dom.querySelector('#csss--export-copy');
    let expDownload = dom.querySelector('#csss--export-download');
    selectedCount = dom.querySelector('#csss--count');
    const stopExporting = ()=>{
        isExporting = false;
        dom.classList.remove('csss--isExporting');
        Array.from(dom.querySelectorAll('.csss--snippet.csss--selected')).forEach(it=>it.classList.remove('csss--selected'));
        while (selectedList.length > 0) selectedList.pop();
        [exp, expAll, expMsg, expCopy, expDownload].forEach(it=>it.classList.remove('csss--active'));
        updateExportSelection();
    };
    exp.addEventListener('click', ()=>{
        if (isExporting) {
            return stopExporting();
        }
        updateExportSelection();
        isExporting = true;
        dom.classList.add('csss--isExporting');
        [exp, expAll, expMsg, expCopy, expDownload].forEach(it=>it.classList.add('csss--active'));
    });
    expAll.addEventListener('click', ()=>{
        const filtered = snippetDomMapper.filter(it=>!it.li.classList.contains('csss--isFiltered') && !it.li.classList.contains('csss--isHidden')).map(it=>it.snippet);
        const isAll = selectedList.length == settings.snippetList.length;
        const isFiltered = selectedList.length == filtered.length && !selectedList.find(it=>!filtered.includes(it));
        if (isFiltered && !isAll) {
            // select all, including hidden snippets
            for (const snippet of settings.snippetList) {
                if (selectedList.includes(snippet)) continue;
                selectedList.push(snippet);
                snippetDomMapper.find(it=>it.snippet == snippet).li.classList.add('csss--selected');
            }
        } else if (isAll) {
            // unselect all snippets
            while (selectedList.length > 0) {
                const snippet = selectedList.pop();
                snippetDomMapper.find(it=>it.snippet == snippet).li.classList.remove('csss--selected');
            }
        } else {
            // select all visible / unfiltered snippets
            // first deselect all filtered snippets
            const deselect = [];
            for (const snippet of selectedList) {
                if (!filtered.includes(snippet)) deselect.push(snippet);
            }
            for (const snippet of deselect) {
                selectedList.splice(selectedList.indexOf(snippet), 1);
                snippetDomMapper.find(it=>it.snippet == snippet).li.classList.remove('csss--selected');
            }
            // then select missing snippets
            for (const snippet of filtered) {
                if (selectedList.includes(snippet)) continue;
                selectedList.push(snippet);
                snippetDomMapper.find(it=>it.snippet == snippet).li.classList.add('csss--selected');
            }
        }
        updateExportSelection();
    });
    expCopy.addEventListener('click', async()=>{
        if (!isExporting) return;
        if (selectedList.length > 0) {
            const text = JSON.stringify(selectedList);
            let copied = false;
            try {
                await navigator.clipboard.writeText(text);
                copied = true;
            } catch { /* fall back below */ }
            if (!copied) {
                const ta = document.createElement('textarea'); {
                    ta.value = text;
                    ta.style.position = 'fixed';
                    ta.style.inset = '0';
                    dom.append(ta);
                    ta.focus();
                    ta.select();
                    try {
                        copied = document.execCommand('copy');
                    } catch (err) {
                        console.error('Unable to copy to clipboard', err);
                    }
                    ta.remove();
                }
            }
            if (copied) toastr.success(`Copied ${selectedList.length} snippet(s) to clipboard.`);
        }
        stopExporting();
    });
    expDownload.addEventListener('click', ()=>{
        if (!isExporting) return;
        if (selectedList.length > 0) {
            const blob = new Blob([JSON.stringify(selectedList)], { type:'text' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); {
                a.href = url;
                a.download = `SillyTavern-CSS-Snippets-${new Date().toISOString()}.json`;
                a.click();
            }
        }
        stopExporting();
    });

    /**@type {HTMLInputElement} */
    const search = dom.querySelector('#csss--searchQuery');
    search.title = [
        'Search snippets',
        '—'.repeat(30),
        'Default: search in snippet name',
        'Use a prefix to search in all or in specific fields.',
        '—'.repeat(30),
        'all:  search in name, content, theme',
        'content:  search in snippet content / CSS',
        'css:  alias for content:',
        'theme:  search in assigned themes',
        'name:  search in name (redundant, this is the default field to search in)',
        'title:  alias for name:',
    ].join('\n');
    search.addEventListener('input', ()=>{
        let fields = ['name', 'title', 'content', 'theme', 'css'];
        let query = search.value;
        if (search.value.startsWith('all:')) {
            query = search.value.slice(4).trim();
        } else if (fields.includes(search.value.split(':')[0])) {
            query = search.value.split(':').slice(1).join(':');
            fields = [search.value.split(':')[0]];
        }
        let re;
        try {
            re = new RegExp(query, 'i');
        } catch {
            re = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        }
        // also match as plain text that ignores spacing / line breaks (same as the editor's find)
        const loose = query.trim() ? new RegExp(looseSearchPattern(query), 'i') : null;
        for (const snippet of settings.snippetList) {
            const li = snippetDomMapper.find(it=>it.snippet == snippet).li;
            let found = false;
            for (const field of fields) {
                found = found || re.test(snippet[field]) || !!loose?.test(snippet[field] ?? '');
            }
            if (found) {
                li.classList.remove('csss--isHidden');
            } else {
                li.classList.add('csss--isHidden');
            }
        }
    });
    const applyFilter = ()=>{
        for (const snippet of settings.snippetList) {
            const li = snippetDomMapper.find(it=>it.snippet == snippet).li;
            if (
                (settings.filters.disabled && snippet.isDisabled)
                || (settings.filters.theme && !snippet.isTheme && snippet.themeList.length > 0)
                || (settings.filters.global && snippet.isGlobal)
                || (settings.filters.thisTheme && snippet.isTheme)
            ) {
                li.classList.add('csss--isFiltered');
            } else {
                li.classList.remove('csss--isFiltered');
            }
        }
        updateExportSelection();
    };
    applyFilter();
    const filterBtn = dom.querySelector('#csss--filter');
    let filterMenu;
    filterBtn.addEventListener('click', ()=>{
        if (filterMenu) {
            filterMenu.remove();
            filterMenu = null;
            return;
        }
        const rect = filterBtn.getBoundingClientRect();
        const managerRect = manager.getBoundingClientRect();
        filterMenu = document.createElement('div'); {
            filterMenu.classList.add('csss--filterMenu');
            filterMenu.classList.add('list-group');
            filterMenu.style.top = `${rect.bottom - managerRect.top}px`;
            filterMenu.style.right = `${managerRect.right - rect.right}px`;
            [
                { key:'disabled', label:'Hide disabled snippets' },
                { key:'theme', label:'Hide snippets for other themes' },
                { key:'thisTheme', label:'Hide snippets for this theme' },
                { key:'global', label:'Hide global snippets' },
            ].forEach(filter=>{
                const item = document.createElement('label'); {
                    item.classList.add('csss--item');
                    item.title = filter.label;
                    const cb = document.createElement('input'); {
                        cb.type = 'checkbox';
                        cb.checked = settings.filters[filter.key];
                        cb.addEventListener('click', ()=>{
                            settings.filters[filter.key] = cb.checked;
                            settings.save();
                            applyFilter();
                        });
                        item.append(cb);
                    }
                    item.append(filter.label);
                    filterMenu.append(item);
                }
            });
            manager.append(filterMenu);
        }
    });

    const settingsBtn = dom.querySelector('#csss--settings');
    if (!settings.csssHidePatched) {
        // make the back button close the settings screen, too
        settings.csssHidePatched = true;
        const originalHide = settings.hide.bind(settings);
        settings.hide = ()=>{
            originalHide();
            const release = releaseSettingsBack;
            releaseSettingsBack = null;
            release?.();
        };
    }
    settingsBtn.addEventListener('click', async()=>{
        await settings.toggle(manager);
        if (settings.dom?.classList.contains('csss--active') && !releaseSettingsBack) {
            releaseSettingsBack = registerBack(()=>{
                releaseSettingsBack = null;
                settings.hide();
            });
        }
    });

    dom.querySelector('.csss--add').addEventListener('click', ()=>createSnippet());

    document.body.append(manager);
    manager.focus();
    startViewportSync();
    releaseManagerBack = registerBack(()=>{
        closeCssManager(true);
    });

    // drag & drop sorting (SillyTavern already ships jQuery UI)
    $(list).sortable({
        delay: getSortableDelay(),
        handle: '.drag-handle',
        stop: ()=>{
            // @ts-ignore
            settings.snippetList.sort((a,b)=>Array.from(list.children).findIndex(it=>it.snippet == a) - Array.from(list.children).findIndex(it=>it.snippet == b));
            saveSettingsDebounced();
        },
    });
    return '';
};



/**
 *
 * @param {HTMLTextAreaElement} message
 */
const addTabSupport = (message)=>{
    message.addEventListener('keydown', async(evt) => {
        if (evt.key == 'Tab' && !evt.shiftKey && !evt.ctrlKey && !evt.altKey) {
            evt.preventDefault();
            const start = message.selectionStart;
            const end = message.selectionEnd;
            if (end - start > 0 && message.value.substring(start, end).includes('\n')) {
                const lineStart = message.value.lastIndexOf('\n', start);
                const count = message.value.substring(lineStart, end).split('\n').length - 1;
                message.value = `${message.value.substring(0, lineStart)}${message.value.substring(lineStart, end).replace(/\n/g, '\n\t')}${message.value.substring(end)}`;
                message.selectionStart = start + 1;
                message.selectionEnd = end + count;
                message.dispatchEvent(new Event('input', { bubbles:true }));
            } else {
                message.value = `${message.value.substring(0, start)}\t${message.value.substring(end)}`;
                message.selectionStart = start + 1;
                message.selectionEnd = end + 1;
                message.dispatchEvent(new Event('input', { bubbles:true }));
            }
        } else if (evt.key == 'Tab' && evt.shiftKey && !evt.ctrlKey && !evt.altKey) {
            evt.preventDefault();
            const start = message.selectionStart;
            const end = message.selectionEnd;
            const lineStart = message.value.lastIndexOf('\n', start);
            const count = message.value.substring(lineStart, end).split('\n\t').length - 1;
            message.value = `${message.value.substring(0, lineStart)}${message.value.substring(lineStart, end).replace(/\n\t/g, '\n')}${message.value.substring(end)}`;
            message.selectionStart = start - 1;
            message.selectionEnd = end - count;
            message.dispatchEvent(new Event('input', { bubbles:true }));
        }
    });
};

const addSyntaxHighlight = (message, messageSyntaxInner, language)=>{
    const updateScroll = () => {
        messageSyntaxInner.scrollTop = message.scrollTop;
        messageSyntaxInner.scrollLeft = message.scrollLeft;
    };
    const updateScrollDebounced = debounce(()=>updateScroll(), 0);

    message.addEventListener('input', () => {
        messageSyntaxInner.innerHTML = hljs.highlight(`${message.value}${message.value.slice(-1) == '\n' ? ' ' : ''}`, { language, ignoreIllegals:true })?.value;
        updateScrollDebounced();
    });
    message.addEventListener('scroll', ()=>{
        updateScrollDebounced();
    });
    message.style.color = 'transparent';
    message.style.background = 'transparent';
    message.style.setProperty('text-shadow', 'none', 'important');
    messageSyntaxInner.innerHTML = hljs.highlight(`${message.value}${message.value.slice(-1) == '\n' ? ' ' : ''}`, { language, ignoreIllegals:true })?.value;
};





init().catch((err)=>{
    console.error('[CSSS]', 'init failed', err);
    try {
        toastr.error(`${err?.message ?? err}`, 'ThemeCssPlus: 시작 중 오류', { timeOut: 0, extendedTimeOut: 0, closeButton: true });
    } catch { /* empty */ }
});
