declare module 'dayjs' {
  export type PluginFunc<T = any> = (option?: T, c?: typeof dayjs, d?: typeof dayjs) => void;
}

declare module 'dayjs/plugin/utc' {
  import { PluginFunc } from 'dayjs';
  const plugin: PluginFunc;
  export default plugin;
}

declare module 'dayjs/plugin/timezone' {
  import { PluginFunc } from 'dayjs';
  const plugin: PluginFunc;
  export default plugin;
}

declare module 'dayjs/plugin/isSameOrBefore' {
  import { PluginFunc } from 'dayjs';
  const plugin: PluginFunc;
  export default plugin;
}
declare module 'dayjs/plugin/localeData' {
  import { PluginFunc } from 'dayjs';
  const plugin: PluginFunc;
  export default plugin;
}