/* IRIS · room transfer in the bass band, exp(+i omega t).
   A cell-centred finite volume Neumann Laplacian, followed by a Chebyshev
   expansion of its complex resolvent. No dense matrix, eigenvector storage,
   FFT interpolation or separate solve per frequency. Units: m, Hz, s.
   For a monopole, the relative free-space Green function is exp(-ikR)/(2R):
   input is the enclosure pressure referred to 1 m into a half space.
   Finite volume methods: https://www.brianhamilton.co/thesis/hamilton2016phdthesis.pdf
   Resolvent expansion: https://doi.org/10.1103/PhysRevB.90.165112
   Mode damping: https://organizers-congress.org/custom/media/SGA23/Downloads/Sven_Friedel_EN.pdf
   Sloped surfaces are stair-stepped. RT60 is a spatially uniform modal
   decay, not a local wall impedance. No diffraction model for sub-cell
   features, no source directivity or mutual acoustic loading.
*/
