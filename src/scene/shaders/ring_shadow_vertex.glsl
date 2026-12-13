vLocalPosition = transformed;
// The Sun in Saturn's local frame. modelMatrix has no scale here, so the transpose of its rotation
// is the inverse.
vSunLocal = transpose(mat3(modelMatrix)) * (uSunWorld - modelMatrix[3].xyz);
