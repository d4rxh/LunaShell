import { ConfigProvider } from 'lunashell-core'

/** @hidden */
export class WebConfigProvider extends ConfigProvider {
    defaults = {
        web: {
            preventAccidentalTabClosure: false,
        },
    }
}
