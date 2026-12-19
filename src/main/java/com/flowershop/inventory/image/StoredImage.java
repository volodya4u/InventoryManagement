package com.flowershop.inventory.image;

// The record only carries a stored image's bytes from a repository read to the HTTP response; nothing compares, hashes
// or prints it, so the array's identity-based equals and hashCode never matter, and a defensive copy would only double
// the memory a download takes.
@SuppressWarnings("ArrayRecordComponent")
public record StoredImage(byte[] bytes, String contentType) {
}
