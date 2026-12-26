declare module 'medium-zoom' {
  interface MediumZoomOptions {
    background?: string
    margin?: number
    scrollOffset?: number
    container?: string | { top: number; right: number; bottom: number; left: number }
    template?: HTMLTemplateElement
  }

  interface MediumZoom {
    attach: (images?: NodeListOf<HTMLImageElement> | HTMLImageElement[] | HTMLImageElement) => void
    detach: () => void
    update: (options?: MediumZoomOptions) => void
    show: () => void
    hide: () => void
    toggle: () => void
    getState: () => { isAnimating: boolean; isExpanded: boolean }
  }

  function mediumZoom(
    images?: NodeListOf<HTMLImageElement> | HTMLImageElement[] | HTMLImageElement | string,
    options?: MediumZoomOptions
  ): MediumZoom

  export default mediumZoom
}
