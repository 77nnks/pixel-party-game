type Child = Node | string | null | false;
type Props<K extends keyof HTMLElementTagNameMap> = Partial<
  Omit<HTMLElementTagNameMap[K], 'style' | 'dataset'>
> & { readonly data?: Readonly<Record<string, string>> };

/** 要素を作る。文字は必ずテキストとして入れるので、名前がHTMLとして働くことはない。 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  { data, ...props }: Props<K> = {},
  ...children: readonly Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  Object.assign(element, props);
  Object.assign(element.dataset, data);
  element.append(
    ...children.filter((child) => child !== null && child !== false),
  );
  return element;
}
