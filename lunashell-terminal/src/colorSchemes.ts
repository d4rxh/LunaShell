import { Injectable } from '@angular/core'
import { TerminalColorSchemeProvider } from './api/colorSchemeProvider'
import { TerminalColorScheme } from 'lunashell-core'

@Injectable({ providedIn: 'root' })
export class DefaultColorSchemes extends TerminalColorSchemeProvider {
    static defaultColorScheme: TerminalColorScheme = {
        name: 'Luna Lain Rose-Noir',
        foreground: '#e8dce0',
        background: '#08080b',
        cursor: '#d48ca0',
        colors: [
            '#08080b',
            '#d48ca0',
            '#8fbc8f',
            '#e6c384',
            '#b06b7e',
            '#c488a8',
            '#9ec3c4',
            '#e8dce0',
            '#3a3238',
            '#e8a0b4',
            '#a8d4a8',
            '#f2d6a2',
            '#d48ca0',
            '#dca6c4',
            '#b8dada',
            '#ffffff',
        ],
    }

    static lunaMonochromeColorScheme: TerminalColorScheme = {
        name: 'Luna Hyprland Monochrome',
        foreground: '#f2f2f2',
        background: '#000000',
        cursor: '#ffffff',
        colors: [
            '#000000',
            '#ff5555',
            '#50fa7b',
            '#f1fa8c',
            '#8be9fd',
            '#bd93f9',
            '#8be9fd',
            '#dcdcdc',
            '#444444',
            '#ff6e6e',
            '#69ff94',
            '#ffffa5',
            '#a4ffff',
            '#d6acff',
            '#a4ffff',
            '#ffffff',
        ],
    }

    static lunaWiredGreenColorScheme: TerminalColorScheme = {
        name: 'Luna Wired CRT Green',
        foreground: '#c8ffe0',
        background: '#040806',
        cursor: '#39ff88',
        colors: [
            '#040806',
            '#ff5f5f',
            '#39ff88',
            '#b8ff66',
            '#26b862',
            '#55d49c',
            '#4dffb8',
            '#c8ffe0',
            '#1b3a28',
            '#ff7f7f',
            '#66ffa3',
            '#ccff88',
            '#39ff88',
            '#7fe6b8',
            '#80ffd0',
            '#ffffff',
        ],
    }

    static defaultLightColorScheme: TerminalColorScheme = {
        name: 'LunaShell Light',
        foreground: '#4d4d4c',
        background: '#f8f9fa',
        cursor: '#4d4d4c',
        colors: [
            '#000000',
            '#c82829',
            '#718c00',
            '#eab700',
            '#4271ae',
            '#8959a8',
            '#3e999f',
            '#ffffff',
            '#000000',
            '#c82829',
            '#718c00',
            '#eab700',
            '#4271ae',
            '#8959a8',
            '#3e999f',
            '#ffffff',
        ],
    }

    async getSchemes (): Promise<TerminalColorScheme[]> {
        return [
            DefaultColorSchemes.defaultColorScheme,
            DefaultColorSchemes.lunaMonochromeColorScheme,
            DefaultColorSchemes.lunaWiredGreenColorScheme,
            DefaultColorSchemes.defaultLightColorScheme,
        ]
    }
}
