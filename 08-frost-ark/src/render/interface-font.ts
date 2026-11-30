export let interfaceFontPrefix = '';
export let interfaceMonoPrefix = '';
export function setInterfaceFonts(ui: boolean, mono: boolean): void {
  interfaceFontPrefix = ui ? '"Imported Interface Font", ' : '';
  interfaceMonoPrefix = mono ? '"Imported Interface Mono", ' : '';
}
