//! EPUB 只需要写出本书的固定目录。使用 ZIP 的 Store 模式，不压缩、不回写，
//! 所以可以直接输出到管道。仅接受 ASCII 文件名和 ZIP32 范围内的大小。
use std::io::{self, Write};

fn crc32(data: &[u8]) -> u32 {
    let mut crc = u32::MAX;
    for &byte in data {
        crc ^= u32::from(byte);
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xedb8_8320 & mask);
        }
    }
    !crc
}

fn limit() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "文件超出本书 ZIP32 写入范围")
}

pub(super) struct Archive<'a, W> {
    out: &'a mut W,
    directory: Vec<u8>,
    offset: u32,
    count: u16,
}

impl<'a, W: Write> Archive<'a, W> {
    pub fn new(out: &'a mut W) -> Self {
        Self {
            out,
            directory: Vec::new(),
            offset: 0,
            count: 0,
        }
    }

    pub fn add(&mut self, name: &str, contents: impl AsRef<[u8]>) -> io::Result<()> {
        if !name.is_ascii() || name.len() >= u16::MAX as usize {
            return Err(limit());
        }
        let data = contents.as_ref();
        let size = u32::try_from(data.len()).map_err(|_| limit())?;
        let next = self
            .offset
            .checked_add(30 + name.len() as u32)
            .and_then(|o| o.checked_add(size))
            .ok_or_else(limit)?;
        self.count = self.count.checked_add(1).ok_or_else(limit)?;
        // 文件头与中央目录共用版本、标志、压缩方式、日期、CRC、大小和长度字段。
        let mut fields = [0u8; 26];
        fields[0..2].copy_from_slice(&10u16.to_le_bytes());
        let date: u16 = ((2026 - 1980) << 9) | (12 << 5) | 21;
        fields[8..10].copy_from_slice(&date.to_le_bytes());
        fields[10..14].copy_from_slice(&crc32(data).to_le_bytes());
        fields[14..18].copy_from_slice(&size.to_le_bytes());
        fields[18..22].copy_from_slice(&size.to_le_bytes());
        fields[22..24].copy_from_slice(&(name.len() as u16).to_le_bytes());

        self.out.write_all(b"PK\x03\x04")?;
        self.out.write_all(&fields)?;
        self.out.write_all(name.as_bytes())?;
        self.out.write_all(data)?;

        self.directory.extend_from_slice(b"PK\x01\x02\x14\x00");
        self.directory.extend_from_slice(&fields);
        self.directory.extend_from_slice(&[0; 10]);
        self.directory.extend_from_slice(&self.offset.to_le_bytes());
        self.directory.extend_from_slice(name.as_bytes());
        self.offset = next;
        Ok(())
    }

    pub fn finish(self) -> io::Result<()> {
        let size = u32::try_from(self.directory.len()).map_err(|_| limit())?;
        self.offset
            .checked_add(size)
            .and_then(|x| x.checked_add(22))
            .ok_or_else(limit)?;
        self.out.write_all(&self.directory)?;
        self.out.write_all(b"PK\x05\x06\0\0\0\0")?;
        self.out.write_all(&self.count.to_le_bytes())?;
        self.out.write_all(&self.count.to_le_bytes())?;
        self.out.write_all(&size.to_le_bytes())?;
        self.out.write_all(&self.offset.to_le_bytes())?;
        self.out.write_all(&[0; 2])
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn standard_checksum() {
        assert_eq!(super::crc32(b"123456789"), 0xcbf4_3926);
        assert_eq!(super::crc32(b""), 0);
    }
}
