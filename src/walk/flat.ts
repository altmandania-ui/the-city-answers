// Flat pictures: the drawing of the opening, signs, plates, sheets of leaves.
/** Firefox draws them in the same line as the street, and the page would stand and wait for its turn; there the page draws them itself.
    In the other browsers it is the other way round: there it is the page that would be held up */
export const FLAT: CanvasRenderingContext2DSettings = { willReadFrequently: /firefox/i.test(navigator.userAgent) }
