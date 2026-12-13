vLocalPosition = transformed;
// The Sun in the mesh's local frame, whose origin is Saturn's center. modelMatrix has no scale
// here, so the transpose of its rotation is the inverse.
vSunLocal = transpose(mat3(modelMatrix)) * (uSunWorld - modelMatrix[3].xyz);
