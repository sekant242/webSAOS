'use strict';
/**
 * themes.js — каталог визуальных пресетов WebSAOS 2.0.
 * Каждый пресет: name (имя), cssClass (структурный класс из themes.css), startIcon (иконка Пуска),
 * bg (цвет фона стола), vars (CSS-переменные), settings (светлая тема, положение кнопок и панели задач).
 */
window.Themes = {
    "win1": {
        name: "Windows 1.0", cssClass: "theme-retro", startIcon: "W", bg: "#55aaaa",
        vars: { "--accent": "#000000", "--win-bg-rgb": "255, 255, 255", "--text": "#000000", "--win-border": "#000000", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win2": {
        name: "Windows 2.0", cssClass: "theme-retro", startIcon: "W2", bg: "#55aaaa",
        vars: { "--accent": "#0000aa", "--win-bg-rgb": "255, 255, 255", "--text": "#000000", "--win-border": "#0000aa", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win3": {
        name: "Windows 3.1", cssClass: "theme-retro", startIcon: "W3", bg: "#c0c0c0",
        vars: { "--accent": "#0000aa", "--win-bg-rgb": "255, 255, 255", "--text": "#000000", "--win-border": "#0000aa", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win95": {
        name: "Windows 95", cssClass: "theme-classic", startIcon: "⊞ Пуск", bg: "#008080",
        vars: { "--accent": "#000080", "--win-bg-rgb": "192, 192, 192", "--text": "#000000", "--win-border": "#dfdfdf", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win98": {
        name: "Windows 98", cssClass: "theme-classic", startIcon: "⊞ Пуск", bg: "#3a6ea5",
        vars: { "--accent": "#0000a0", "--win-bg-rgb": "192, 192, 192", "--text": "#000000", "--win-border": "#dfdfdf", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win2000": {
        name: "Windows 2000", cssClass: "theme-classic", startIcon: "⊞ Start", bg: "#3a6ea5",
        vars: { "--accent": "#0a246a", "--win-bg-rgb": "212, 208, 200", "--text": "#000000", "--win-border": "#dfdfdf", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "winxp": {
        name: "Windows XP", cssClass: "theme-winxp", startIcon: "⊞ пуск", bg: "#0055e5",
        vars: { "--accent": "#0055e5", "--win-bg-rgb": "236, 233, 216", "--text": "#000000", "--win-border": "#0055e5", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "8px 8px 0px 0px", "--btn-radius": "3px 3px 3px 3px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "winvista": {
        name: "Windows Vista", cssClass: "theme-aero", startIcon: "⊞", bg: "#0a141a",
        vars: { "--accent": "#008080", "--win-bg-rgb": "20, 30, 35", "--text": "#e6eef8", "--win-border": "#444444", "--win-opacity": "0.6", "--glass-blur": "12px", "--win-radius": "8px 8px 8px 8px", "--btn-radius": "4px 4px 4px 4px", "--menu-radius": "8px 8px 8px 8px" },
        settings: { isLightMode: false, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win7": {
        name: "Windows 7", cssClass: "theme-aero", startIcon: "⊞", bg: "#1f4b8e",
        vars: { "--accent": "#3b82f6", "--win-bg-rgb": "220, 230, 245", "--text": "#000", "--win-border": "#aaccff", "--win-opacity": "0.5", "--glass-blur": "15px", "--win-radius": "8px 8px 8px 8px", "--btn-radius": "4px 4px 4px 4px", "--menu-radius": "8px 8px 8px 8px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win8": {
        name: "Windows 8", cssClass: "theme-metro", startIcon: "⊞", bg: "#180052",
        vars: { "--accent": "#2b579a", "--win-bg-rgb": "255, 255, 255", "--text": "#000000", "--win-border": "#2b579a", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win10": {
        name: "Windows 10", cssClass: "theme-fluent", startIcon: "⊞", bg: "#0078d7",
        vars: { "--accent": "#0078d7", "--win-bg-rgb": "30, 30, 30", "--text": "#ffffff", "--win-border": "#444444", "--win-opacity": "0.95", "--glass-blur": "5px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: false, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win11": {
        name: "Windows 11", cssClass: "theme-mica", startIcon: "❖", bg: "#0067c0",
        vars: { "--accent": "#0067c0", "--win-bg-rgb": "243, 243, 243", "--text": "#1a1a1a", "--win-border": "#d1d1d1", "--win-opacity": "0.85", "--glass-blur": "25px", "--win-radius": "12px 12px 12px 12px", "--btn-radius": "6px 6px 6px 6px", "--menu-radius": "12px 12px 12px 12px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "win12": {
        name: "Windows 12 (Concept)", cssClass: "theme-win12", startIcon: "❖", bg: "#e6f0fa",
        vars: { "--accent": "#3b82f6", "--win-bg-rgb": "250, 250, 250", "--text": "#111111", "--win-border": "rgba(0,0,0,0.1)", "--win-opacity": "0.75", "--glass-blur": "35px", "--win-radius": "20px 20px 20px 20px", "--btn-radius": "10px 10px 10px 10px", "--menu-radius": "20px 20px 20px 20px" },
        settings: { isLightMode: true, winCtrlPos: "center", taskbarPos: "horizontal" }
    },
    "macos": {
        name: "macOS", cssClass: "theme-macos", startIcon: "🍎", bg: "#1a2b3c",
        vars: { "--accent": "#007aff", "--win-bg-rgb": "30, 30, 30", "--text": "#ffffff", "--win-border": "rgba(255,255,255,0.1)", "--win-opacity": "0.8", "--glass-blur": "30px", "--win-radius": "14px 14px 14px 14px", "--btn-radius": "8px 8px 8px 8px", "--menu-radius": "14px 14px 14px 14px" },
        settings: { isLightMode: false, winCtrlPos: "left", taskbarPos: "horizontal" }
    },
    "ubuntu": {
        name: "Ubuntu Linux", cssClass: "theme-ubuntu", startIcon: "⭕", bg: "#4c0030",
        vars: { "--accent": "#e95420", "--win-bg-rgb": "44, 0, 30", "--text": "#ffffff", "--win-border": "#5e2750", "--win-opacity": "0.95", "--glass-blur": "0px", "--win-radius": "8px 8px 8px 8px", "--btn-radius": "4px 4px 4px 4px", "--menu-radius": "8px 8px 8px 8px" },
        settings: { isLightMode: false, winCtrlPos: "left", taskbarPos: "vertical" }
    },
    "chromeos": {
        name: "ChromeOS", cssClass: "theme-chromeos", startIcon: "⚪", bg: "#8ab4f8",
        vars: { "--accent": "#8ab4f8", "--win-bg-rgb": "255, 255, 255", "--text": "#202124", "--win-border": "rgba(0,0,0,0.1)", "--win-opacity": "0.9", "--glass-blur": "10px", "--win-radius": "16px 16px 16px 16px", "--btn-radius": "20px 20px 20px 20px", "--menu-radius": "16px 16px 16px 16px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "kde": {
        name: "KDE Plasma", cssClass: "theme-kde", startIcon: "K", bg: "#232629",
        vars: { "--accent": "#3daee9", "--win-bg-rgb": "35, 38, 41", "--text": "#eff0f1", "--win-border": "#4d5057", "--win-opacity": "0.85", "--glass-blur": "15px", "--win-radius": "6px 6px 6px 6px", "--btn-radius": "4px 4px 4px 4px", "--menu-radius": "6px 6px 6px 6px" },
        settings: { isLightMode: false, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "amiga": {
        name: "AmigaOS", cssClass: "theme-amiga", startIcon: "A", bg: "#55aaff",
        vars: { "--accent": "#f39c12", "--win-bg-rgb": "170, 170, 170", "--text": "#000000", "--win-border": "#0055aa", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: true, winCtrlPos: "right", taskbarPos: "horizontal" }
    },
    "msdos": {
        name: "MS-DOS Terminal", cssClass: "theme-msdos", startIcon: "C:\\>", bg: "#000000",
        vars: { "--accent": "#00ff00", "--win-bg-rgb": "0, 0, 0", "--text": "#00ff00", "--win-border": "#00ff00", "--win-opacity": "1", "--glass-blur": "0px", "--win-radius": "0px 0px 0px 0px", "--btn-radius": "0px 0px 0px 0px", "--menu-radius": "0px 0px 0px 0px" },
        settings: { isLightMode: false, winCtrlPos: "right", taskbarPos: "horizontal" }
    }
};
